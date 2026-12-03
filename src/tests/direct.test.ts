import { test, expect, beforeEach, afterEach } from "vitest"
import { createHash, randomBytes } from "node:crypto"
import { Readable } from "node:stream"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import Fastify from "fastify"
import multipart from "@fastify/multipart"
import { HEAD_BYTES, receiveFileStream } from "../stream.js"
import { directFilenameClean } from "../uploads.js"
import { DirectQuerySchema } from "../schema.js"
import { sharexConfig, sharexFilename } from "../sharex.js"

function sha256(buf: Buffer): string {
    return createHash("sha256").update(buf).digest("hex")
}

let tmp = ""
beforeEach(async () => { tmp = await fs.mkdtemp(path.join(os.tmpdir(), "direct-")) })
afterEach(async () => { await fs.rm(tmp, { recursive: true, force: true }) })

// ---- receiveFileStream ----

test("receiveFileStream hashes, sizes and samples a file split over many chunks", async () => {
    const data = randomBytes(HEAD_BYTES * 2 + 123)
    const parts: Buffer[] = []
    for (let i = 0; i < data.length; i += 1000) parts.push(data.subarray(i, i + 1000))

    const file = await receiveFileStream(Readable.from(parts), tmp)
    expect(file.sha256).toBe(sha256(data))
    expect(file.bytes).toBe(data.length)
    expect(file.head).toEqual(data.subarray(0, HEAD_BYTES))
    expect(await fs.readFile(file.tmp_path)).toEqual(data)
})

test("receiveFileStream accepts an empty file", async () => {
    const file = await receiveFileStream(Readable.from([]), tmp)
    expect(file.bytes).toBe(0)
    expect(file.sha256).toBe(sha256(Buffer.alloc(0)))
})

test("receiveFileStream removes its temp file when the stream fails", async () => {
    async function* failing() {
        yield Buffer.from("partial")
        throw new Error("socket closed")
    }
    await expect(receiveFileStream(failing(), tmp)).rejects.toThrow("socket closed")
    expect(await fs.readdir(tmp)).toEqual([])
})

// ---- filename and query ----

test("directFilenameClean strips paths and control characters", () => {
    expect(directFilenameClean("Screenshot 2026-12-02.png")).toBe("Screenshot 2026-12-02.png")
    expect(directFilenameClean("C:\\Users\\me\\shot.png")).toBe("shot.png")
    expect(directFilenameClean("../../etc/passwd")).toBe("passwd")
    expect(directFilenameClean("a\u0000b\nc.png")).toBe("abc.png")
    expect(directFilenameClean("  ")).toBe("file")
    expect(directFilenameClean("..")).toBe("file")
    expect(directFilenameClean(undefined)).toBe("file")
    expect(Array.from(directFilenameClean("x".repeat(400))).length).toBe(255)
})

test("DirectQuerySchema defaults to private and untitled", () => {
    expect(DirectQuerySchema.parse({})).toEqual({ public: false, title: "" })
    expect(DirectQuerySchema.parse({ public: "1", title: " shot " })).toEqual({ public: true, title: "shot" })
    expect(DirectQuerySchema.parse({ public: "true" }).public).toBe(true)
    expect(DirectQuerySchema.safeParse({ public: "yes" }).success).toBe(false)
})

// ---- ShareX config ----

test("sharexConfig points ShareX at /api/v2/direct without any token", () => {
    const config = sharexConfig("https://femboyz.cloud/", "femboyz.cloud")
    expect(config).toMatchObject({
        Name: "femboyz.cloud",
        RequestMethod: "POST",
        RequestURL: "https://femboyz.cloud/api/v2/direct",
        Body: "MultipartFormData",
        FileFormName: "file",
        URL: "{json:url}",
        ThumbnailURL: "{json:raw_url}",
        ErrorMessage: "{json:error}"
    })
    expect(config).not.toHaveProperty("Headers")
    expect(sharexConfig("http://localhost:3000", "x").RequestURL).toBe("http://localhost:3000/api/v2/direct")
})

test("sharexFilename names the file after the site", () => {
    expect(sharexFilename("femboyz.cloud")).toBe("femboyz.cloud.sxcu")
    expect(sharexFilename("femboyz.cloud (dev)")).toBe("femboyz.cloud-dev.sxcu")
    expect(sharexFilename("!!!")).toBe("uploader.sxcu")
})

// ---- multipart: the size check the route relies on ----

function multipartBody(boundary: string, fields: Array<{ name: string, filename?: string, data: Buffer }>): Buffer {
    const chunks: Buffer[] = []
    for (const f of fields) {
        const disposition = `form-data; name="${f.name}"${f.filename === undefined ? "" : `; filename="${f.filename}"`}`
        const type = f.filename === undefined ? "" : "Content-Type: image/png\r\n"
        chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: ${disposition}\r\n${type}\r\n`), f.data, Buffer.from("\r\n"))
    }
    chunks.push(Buffer.from(`--${boundary}--\r\n`))
    return Buffer.concat(chunks)
}

async function multipartServer(max_bytes: number) {
    const app = Fastify()
    await app.register(multipart, { throwFileSizeLimit: false })
    app.post("/direct", async request => {
        const part = await request.file({ limits: { fileSize: max_bytes, files: 1 } })
        if (!part) return { none: true }
        const file = await receiveFileStream(part.file, tmp)
        return { filename: part.filename, bytes: file.bytes, sha256: file.sha256, truncated: part.file.truncated }
    })
    return app
}

test("a file within the limit streams whole, even after a text field", async () => {
    const app = await multipartServer(1024)
    const data = randomBytes(1024)
    const boundary = "----femboyz"
    const res = await app.inject({
        method: "POST", url: "/direct",
        headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
        payload: multipartBody(boundary, [{ name: "note", data: Buffer.from("hi") }, { name: "file", filename: "shot.png", data }])
    })
    expect(res.json()).toEqual({ filename: "shot.png", bytes: 1024, sha256: sha256(data), truncated: false })
    await app.close()
})

test("a file over the limit comes back truncated instead of throwing", async () => {
    const app = await multipartServer(1024)
    const boundary = "----femboyz"
    const res = await app.inject({
        method: "POST", url: "/direct",
        headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
        payload: multipartBody(boundary, [{ name: "file", filename: "big.png", data: randomBytes(4096) }])
    })
    expect(res.json()).toMatchObject({ truncated: true, bytes: 1024 })
    await app.close()
})

test("a form with no file part yields nothing", async () => {
    const app = await multipartServer(1024)
    const boundary = "----femboyz"
    const res = await app.inject({
        method: "POST", url: "/direct",
        headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
        payload: multipartBody(boundary, [{ name: "note", data: Buffer.from("hi") }])
    })
    expect(res.json()).toEqual({ none: true })
    await app.close()
})
