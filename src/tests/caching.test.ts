import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { Readable } from "node:stream"
import Fastify, { type FastifyInstance } from "fastify"
import type { StorageDBUploadInstance } from "../schema.js"

const state = vi.hoisted(() => ({
    uploads: new Map<string, StorageDBUploadInstance>(),
    blobs: new Map<string, Buffer>(),
    downloads: [] as Array<{ id: string; fid: number }>
}))

vi.mock("../database.js", () => ({
    getDB: () => ({
        collection: () => ({
            findOne: async (filter: { id_pub?: string }) => {
                if (!filter.id_pub) return null
                return state.uploads.get(filter.id_pub) ?? null
            },
            find: (filter: { id_pub?: { $in?: string[] } }) => ({
                toArray: async () => {
                    const ids = filter.id_pub?.$in ?? []
                    return ids.flatMap(id => {
                        const doc = state.uploads.get(id)
                        return doc ? [doc] : []
                    })
                }
            }),
            updateOne: async (filter: { id_pub?: string }) => {
                if (filter.id_pub) state.downloads.push({ id: filter.id_pub, fid: 0 })
                return { matchedCount: 1 }
            }
        })
    })
}))

vi.mock("../storage.js", () => ({
    createFileReadStream: (hash: string, range?: { start: number; end: number }) => {
        const buf = state.blobs.get(hash) ?? Buffer.alloc(0)
        const slice = range ? buf.subarray(range.start, range.end + 1) : buf
        return Readable.from([slice])
    },
    getIncomingDir: () => "/tmp",
    getStorageFree: () => 1024 * 1024 * 1024,
    getStorageLimit: () => 2 * 1024 * 1024 * 1024,
    getStorageUsage: () => 1024 * 1024 * 1024,
    isThereEnoughStorageFor: () => true,
    storage_reserve: () => true,
    storage_release: () => {}
}))

import { envs } from "../config.js"
import {
    askMaxFileUploadSizeHandler,
    getUploadHandler,
    sharexConfigHandler,
    uploadsBatchHandler
} from "../api.js"

function makeFileUpload(id: string, isPublic: boolean, hash: string, payload: Buffer): StorageDBUploadInstance {
    state.blobs.set(hash, payload)
    const doc: StorageDBUploadInstance = {
        id_pub: id,
        public: isPublic,
        status: "ready",
        meta: { title: `Upload ${id}`, desc: "" },
        stat: { views: 3, up: 0, down: 0 },
        issuer: { ip: "127.0.0.1", ua: "test", uuid: "test" },
        when: "2026-10-01T12:00:00.000Z",
        type: "album",
        files: [{
            filename: "photo.png",
            size: payload.byteLength,
            mime: "image/png",
            hashkey256: hash,
            stat_dl: 0
        }]
    }
    state.uploads.set(id, doc)
    return doc
}

let app: FastifyInstance

beforeEach(async () => {
    state.uploads.clear()
    state.blobs.clear()
    state.downloads = []
    envs.BASE_URL = "https://femboyz.cloud"
    envs.SITE_NAME = "femboyz.cloud"

    app = Fastify({ logger: false })
    app.get("/api/v2/uploads", uploadsBatchHandler)
    app.get("/api/v2/maxfsize", askMaxFileUploadSizeHandler)
    app.get("/api/v2/direct/sharex.sxcu", sharexConfigHandler)
    app.get("/:id", getUploadHandler)
    app.get("/:id/:fid", getUploadHandler)
    await app.ready()
})

afterEach(async () => {
    await app.close()
})

test("GET /:id/:fid serves immutable public cache headers and opaque ETag with 304 support", async () => {
    const hash = "a".repeat(64)
    const body = Buffer.from("0123456789abcdef")
    makeFileUpload("100XABCD", true, hash, body)

    const res = await app.inject({ method: "GET", url: "/100XABCD/0" })
    expect(res.statusCode).toBe(200)
    expect(res.headers["cache-control"]).toBe("public, max-age=31536000, immutable, no-transform")
    expect(res.headers.etag).toMatch(/^"[A-Za-z0-9_-]{27}"$/)
    expect(res.headers.etag).not.toContain(hash)
    expect(res.rawPayload).toEqual(body)

    const reval = await app.inject({
        method: "GET",
        url: "/100XABCD/0",
        headers: { "if-none-match": String(res.headers.etag) }
    })
    expect(reval.statusCode).toBe(304)
    expect(reval.headers.etag).toBe(res.headers.etag)
    expect(reval.headers["cache-control"]).toBe("public, max-age=31536000, immutable, no-transform")
    expect(reval.rawPayload.byteLength).toBe(0)

    const head = await app.inject({ method: "HEAD", url: "/100XABCD/0" })
    expect(head.statusCode).toBe(200)
    expect(head.headers.etag).toBe(res.headers.etag)
    expect(head.headers["cache-control"]).toBe("public, max-age=31536000, immutable, no-transform")
})

test("GET /:id/:fid uses private caching for unlisted uploads and isolates ETags for shared blobs", async () => {
    const sharedHash = "b".repeat(64)
    const body = Buffer.from("shared bytes")
    makeFileUpload("101XABCD", false, sharedHash, body)
    makeFileUpload("102XABCD", true, sharedHash, body)

    const unlisted = await app.inject({ method: "GET", url: "/101XABCD/0" })
    const listed = await app.inject({ method: "GET", url: "/102XABCD/0" })

    expect(unlisted.headers["cache-control"]).toBe("private, max-age=31536000, immutable, no-transform")
    expect(listed.headers["cache-control"]).toBe("public, max-age=31536000, immutable, no-transform")
    expect(unlisted.headers.etag).not.toBe(listed.headers.etag)
})

test("GET /:id/:fid enforces strong If-Range before returning 206 Partial Content", async () => {
    const body = Buffer.from("0123456789")
    makeFileUpload("103XABCD", true, "c".repeat(64), body)

    const initial = await app.inject({ method: "GET", url: "/103XABCD/0" })
    const etag = String(initial.headers.etag)

    const partial = await app.inject({
        method: "GET",
        url: "/103XABCD/0",
        headers: { range: "bytes=2-5", "if-range": etag }
    })
    expect(partial.statusCode).toBe(206)
    expect(partial.headers["content-range"]).toBe("bytes 2-5/10")
    expect(partial.rawPayload).toEqual(Buffer.from("2345"))

    const mismatched = await app.inject({
        method: "GET",
        url: "/103XABCD/0",
        headers: { range: "bytes=2-5", "if-range": '"stale-etag"' }
    })
    expect(mismatched.statusCode).toBe(200)
    expect(mismatched.headers["content-range"]).toBeUndefined()
    expect(mismatched.rawPayload).toEqual(body)
})

test("GET /:id/:fid?dl=1 sets Cache-Control: no-store and skips 304 so downloads are always counted", async () => {
    const body = Buffer.from("download payload")
    makeFileUpload("104XABCD", true, "d".repeat(64), body)

    const res = await app.inject({
        method: "GET",
        url: "/104XABCD/0?dl=1",
        headers: { "if-none-match": "*" }
    })
    expect(res.statusCode).toBe(200)
    expect(res.headers["cache-control"]).toBe("no-store")
    expect(res.headers.etag).toBeUndefined()
    expect(res.headers["content-disposition"]).toContain("attachment;")
    expect(state.downloads).toHaveLength(1)
})

test("GET /:id sends Vary: Accept, ETag, Cache-Control, and 304 for JSON and HTML", async () => {
    makeFileUpload("105XABCD", true, "e".repeat(64), Buffer.from("img"))

    const jsonRes = await app.inject({
        method: "GET",
        url: "/105XABCD",
        headers: { accept: "application/json" }
    })
    expect(jsonRes.statusCode).toBe(200)
    expect(jsonRes.headers.vary).toBe("Accept")
    expect(jsonRes.headers["cache-control"]).toBe("public, no-cache")
    expect(jsonRes.headers.etag).toBeTruthy()
    expect(jsonRes.json()).toMatchObject({ id: "105XABCD", type: "album" })

    const htmlRes = await app.inject({
        method: "GET",
        url: "/105XABCD",
        headers: { accept: "text/html" }
    })
    expect(htmlRes.statusCode).toBe(200)
    expect(htmlRes.headers.vary).toBe("Accept")
    expect(htmlRes.headers.etag).not.toBe(jsonRes.headers.etag)

    const notModified = await app.inject({
        method: "GET",
        url: "/105XABCD",
        headers: { accept: "application/json", "if-none-match": String(jsonRes.headers.etag) }
    })
    expect(notModified.statusCode).toBe(304)
    expect(notModified.headers.vary).toBe("Accept")
})

test("GET /api/v2/uploads sends private, no-cache and supports 304 revalidation", async () => {
    makeFileUpload("106XABCD", false, "f".repeat(64), Buffer.from("x"))

    const first = await app.inject({ method: "GET", url: "/api/v2/uploads?ids=106XABCD,999XMISS" })
    expect(first.statusCode).toBe(200)
    expect(first.headers["cache-control"]).toBe("private, no-cache")
    expect(first.headers.etag).toBeTruthy()
    expect(first.json()).toMatchObject({ missing: ["999XMISS"] })

    const second = await app.inject({
        method: "GET",
        url: "/api/v2/uploads?ids=106XABCD,999XMISS",
        headers: { "if-none-match": String(first.headers.etag) }
    })
    expect(second.statusCode).toBe(304)
})

test("GET /api/v2/maxfsize sends Vary: X-Upload-Token, ETag, and 304 when anonymous", async () => {
    const first = await app.inject({ method: "GET", url: "/api/v2/maxfsize" })
    expect(first.statusCode).toBe(200)
    expect(first.headers.vary).toBe("X-Upload-Token")
    expect(first.headers["cache-control"]).toBe("public, no-cache")
    expect(first.headers.etag).toBeTruthy()

    const second = await app.inject({
        method: "GET",
        url: "/api/v2/maxfsize",
        headers: { "if-none-match": String(first.headers.etag) }
    })
    expect(second.statusCode).toBe(304)
})

test("GET /api/v2/direct/sharex.sxcu caches for 1 hour with ETag and 304", async () => {
    const first = await app.inject({ method: "GET", url: "/api/v2/direct/sharex.sxcu" })
    expect(first.statusCode).toBe(200)
    expect(first.headers["cache-control"]).toBe("public, max-age=3600")
    expect(first.headers.etag).toBeTruthy()

    const second = await app.inject({
        method: "GET",
        url: "/api/v2/direct/sharex.sxcu",
        headers: { "if-none-match": String(first.headers.etag) }
    })
    expect(second.statusCode).toBe(304)
})
