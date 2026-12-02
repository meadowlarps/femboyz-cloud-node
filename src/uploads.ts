import type { FastifyRequest } from "fastify"
import { StorageDBUploadInstanceSchema, type NoteUpload, type StorageDBUploadInstance, type XMetaFiles } from "./schema.js"
import { commitFile, deleteFile } from "./storage.js"
import type { ReceivedFile } from "./stream.js"
import { WASMagic } from "wasmagic"
import { errorFileLogger, scope } from "./logger.js"
import { getDB } from "./database.js"
import { envs } from "./config.js"
import { buildAdminPipeline, cleanupUnreferencedFiles, withStorageMutationLock, type AdminQuery } from "./admin.js"
import { randomInt } from "node:crypto"
import { feed_update_upload, feed_upload_add, feed_upload_remove } from "./feed.js"
import { httpError } from "./httpError.js"

const scopelog = scope("uploads")
const magic = await WASMagic.create()
scopelog.info("WASMagic initialized")

export async function getUploadByID(id: string): Promise<StorageDBUploadInstance | null> {
    const doc = await getDB()
        .collection(envs.MDB_COLLECTION_UPLOADS)
        .findOne({ id_pub: id }, { projection: { _id: 0 } })
        .catch(err => {
            const message = err instanceof Error ? err.message : String(err)
            scopelog.error(`Failed to fetch upload ${id}: ${message}`)
            throw Object.assign(new Error("Database error"), { statusCode: 500 })
        })
    if (!doc) return null
    const result = StorageDBUploadInstanceSchema.safeParse(doc)
    if (!result.success) {
        scopelog.error(`Invalid document for ID ${id}: ${JSON.stringify(result.error.issues)}`)
        throw Object.assign(new Error("Corrupt upload document"), { statusCode: 500 })
    }
    return result.data
}

export const UPLOAD_BATCH_MAX_IDS = 100

/** Parses `?ids=A,B,C` into unique IDs, keeping the requested order. */
export function parseUploadIDsQuery(query: unknown): string[] {
    const raw = (query as { ids?: unknown } | undefined)?.ids
    const ids = typeof raw === "string"
        ? [...new Set(raw.split(",").map(id => id.trim()).filter(id => id !== ""))]
        : []
    if (ids.length === 0 || ids.length > UPLOAD_BATCH_MAX_IDS || ids.some(id => id.length > 32))
        throw httpError(400, `List between 1 and ${UPLOAD_BATCH_MAX_IDS} upload IDs.`)
    return ids
}

/** Fetches several uploads in one query. Unknown IDs are simply absent from the result. */
export async function getUploadsByIDs(ids: string[]): Promise<StorageDBUploadInstance[]> {
    const docs = await getDB()
        .collection(envs.MDB_COLLECTION_UPLOADS)
        .find({ id_pub: { $in: ids } }, { projection: { _id: 0 } })
        .toArray()
        .catch(err => {
            const message = err instanceof Error ? err.message : String(err)
            scopelog.error(`Failed to fetch uploads batch (${ids.length} IDs): ${message}`)
            throw Object.assign(new Error("Database error"), { statusCode: 500 })
        })
    return docs.map(doc => {
        const result = StorageDBUploadInstanceSchema.safeParse(doc)
        if (!result.success) {
            scopelog.error(`Invalid document in uploads batch: ${JSON.stringify(result.error.issues)}`)
            throw Object.assign(new Error("Corrupt upload document"), { statusCode: 500 })
        }
        return result.data
    })
}

export async function incrementUploadView(id: string): Promise<boolean> {
    const result = await getDB()
        .collection(envs.MDB_COLLECTION_UPLOADS)
        .updateOne(
            { id_pub: id },
            { $inc: { "stat.views": 1 } }
        )
        .catch(err => {
            const message = err instanceof Error ? err.message : String(err)
            scopelog.error(`Failed to count view of ${id}: ${message}`)
            throw Object.assign(new Error("Database error"), { statusCode: 500 })
        })

    if (result.matchedCount === 0) return false
    await feed_update_upload(id)
    return true
}

/** Best-effort counter bump — never blocks or fails the file response it accompanies. */
export async function incrementFileDownload(id: string, fileIndex: number): Promise<void> {
    await getDB()
        .collection(envs.MDB_COLLECTION_UPLOADS)
        .updateOne(
            { id_pub: id },
            { $inc: { [`files.${fileIndex}.stat_dl`]: 1, "stat.down": 1 } })
        .catch(err => {
            const message = err instanceof Error ? err.message : String(err)
            scopelog.error(`Failed to count download of ${id}/${fileIndex}: ${message}`)
        })
}

export async function getAdminUploadPage(query: AdminQuery, baseUrl: string) {
    const collection = getDB().collection(envs.MDB_COLLECTION_UPLOADS)
    const [facet] = await collection.aggregate(buildAdminPipeline(query)).toArray().catch(err => {
        const message = err instanceof Error ? err.message : String(err)
        scopelog.error(`Failed to fetch admin uploads: ${message}`)
        throw Object.assign(new Error("Database error"), { statusCode: 500 })
    })
    const rawItems = Array.isArray(facet?.items) ? facet.items : []
    const items = rawItems.map(raw => {
        const result = StorageDBUploadInstanceSchema.safeParse(raw)
        if (!result.success) {
            scopelog.error(`Invalid upload in admin list: ${JSON.stringify(result.error.issues)}`)
            throw Object.assign(new Error("Corrupt upload document"), { statusCode: 500 })
        }
        const upload = result.data
        const common = {
            id: upload.id_pub,
            type: upload.type,
            public: upload.public,
            status: upload.status,
            meta: upload.meta,
            issuer: upload.issuer,
            when: upload.when,
            stats: upload.stat,
            fileCount: upload.type === "link" || upload.type === "note" ? 0 : upload.files.length,
            totalSize: upload.type === "link" || upload.type === "note" ? 0 : upload.files.reduce((sum, file) => sum + file.size, 0)
        }

        if (upload.type === "link") return { ...common, files: [], link: upload.link.redir }
        if (upload.type === "note") return { ...common, files: [], note_preview: notePreview(upload.note.text), note_length: upload.note.text.length }
        return {
            ...common,
            files: upload.files.map((file, index) => ({
                index,
                filename: file.filename,
                size: file.size,
                mime: file.mime,
                url: `${baseUrl.replace(/\/$/, "")}/${upload.id_pub}/${index}`,
                stat_dl: file.stat_dl
            }))
        }
    })

    const matchedCount = Number(facet?.matched?.[0]?.count ?? 0)
    const totalCount = Number(facet?.total?.[0]?.count ?? 0)
    return {
        items,
        page: query.page,
        pageSize: query.limit,
        matchedCount,
        totalCount,
        totalPages: Math.ceil(matchedCount / query.limit)
    }
}

export async function deleteUploadByID(id: string) {
    return withStorageMutationLock(async () => {
        const collection = getDB().collection(envs.MDB_COLLECTION_UPLOADS)
        const deleted = await collection.findOneAndDelete({ id_pub: id }).catch(err => {
            errorFileLogger.error({ err }, `Failed to delete upload ${id}`)
            throw Object.assign(new Error("Database error"), { statusCode: 500 })
        })
        if (!deleted) return null
        feed_upload_remove(id)

        const files = Array.isArray(deleted.files) ? deleted.files : []
        const hashes = files.flatMap(file => typeof file?.hashkey256 === "string" ? [file.hashkey256] : [])
        const cleanup = await cleanupUnreferencedFiles(
            hashes,
            async hash => Boolean(await collection.findOne(
                { "files.hashkey256": hash },
                { projection: { _id: 1 } }
            )),
            deleteFile
        )

        for (const failure of cleanup.failures)
            errorFileLogger.error({ err: failure.error, hash: failure.hash }, `Failed to clean up blob for deleted upload ${id}`)

        scopelog.info(`Admin deleted upload ${id}; reclaimed ${cleanup.reclaimedBytes} byte(s)`)
        return {
            deleted: true as const,
            id,
            reclaimedBytes: cleanup.reclaimedBytes,
            sharedFilesKept: cleanup.sharedFilesKept,
            cleanupFailures: cleanup.failures.length
        }
    })
}

export async function receiveLinkReturnID(request: FastifyRequest): Promise<string> {
    const id_pub = await genSafeID()
    const body = request.body as { type: string, link: string }

    // ping site to check if link is alive
    let status: number
    try {
        status = (await fetch(body.link, { method: "HEAD", redirect: "manual" })).status
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        scopelog.error(`Failed to reach provided link: ${message}`)
        throw httpError(422, "Link unreachable.", message)
    }
    if (status >= 400 && status < 500)
        throw httpError(422, `Link returned HTTP ${status}.`)

    const mongoDocument: StorageDBUploadInstance = {
        id_pub: id_pub,
        public: false,
        status: "ready",
        meta:   { title: "", desc: "" },
        stat:   { views: 0, up: 0, down: 0 },
        issuer: {
            ip:     request.ip,
            ua:     request.headers["user-agent"] as string ?? "unknown",
            uuid:   request.headers["x-client-uuid"] as string ?? "not-implemented"
        },
        when: new Date().toISOString(),
        type: "link",
        link: { redir: body.link }
    }

    await insertUploadDocument(mongoDocument)

    scopelog.info(`Upload ${mongoDocument.id_pub} saved to database as redirect link: ${body.link}`)

    return mongoDocument.id_pub
}

export async function receiveNoteReturnID(request: FastifyRequest, note: NoteUpload): Promise<string> {
    const mongoDocument: StorageDBUploadInstance = {
        id_pub: await genSafeID(),
        public: note.is_public,
        status: "ready",
        meta:   { title: note.meta.title, desc: "" },
        stat:   { views: 0, up: 0, down: 0 },
        issuer: {
            ip:     request.ip,
            ua:     request.headers["user-agent"] as string ?? "unknown",
            uuid:   request.headers["x-client-uuid"] as string ?? "not-implemented"
        },
        when: new Date().toISOString(),
        type: "note",
        note: { text: note.text }
    }

    await insertUploadDocument(mongoDocument)
    feed_upload_add(mongoDocument)

    scopelog.info(`Upload ${mongoDocument.id_pub} saved to database as note (${note.text.length} chars)`)

    return mongoDocument.id_pub
}

export async function receiveUploadReturnID(request: FastifyRequest, _meta: XMetaFiles, _files: ReceivedFile[], id_token?: string): Promise<{ id: string, type: string}> {
    return withStorageMutationLock(() => receiveUploadUnlocked(request, _meta, _files, id_token))
}

async function receiveUploadUnlocked(request: FastifyRequest, _meta: XMetaFiles, _files: ReceivedFile[], id_token?: string): Promise<{ id: string, type: string}> {
    // DONE: check STORAGE_LIMIT_BYTES before writing -> done in API route handler to reject immediately on limit exceed
    // DONE: move each verified temp file to STORAGE_DIR/<sha256>
    // DONE: save document to MongoDB

    // console.debug("Received upload metadata:", _meta)
    scopelog.debug(`Received file sizes: ${_meta.files.map(f => f.bytes)}`)

    const mongoDocument: StorageDBUploadInstance = {
        id_pub: idGen(),
        public: _meta.is_public,
        status: "ready",
        meta:   _meta.meta,
        stat: { views: 0, up: 0, down: 0 },
        issuer: {
            ip:     request.ip,
            ua:     request.headers["user-agent"] as string ?? "unknown",
            uuid:   request.headers["x-client-uuid"] as string ?? "not-implemented",
            ...(id_token === undefined ? {} : { token: id_token })
        },
        when: new Date().toISOString(),
        type: "files",
        files: []
    }

    scopelog.debug(`Generated unique public ID: ${mongoDocument.id_pub}`)

    // process files — sequential so duplicate hashes within one upload can't both pass commitFile's dedupe check
    for (const [index, _file] of _files.entries()) {
        const xfile = _meta.files[index]!
        mongoDocument.files.push({
            filename:       xfile.filename,
            size:           xfile.bytes,
            mime:           magic.detect(_file.head),
            hashkey256:     xfile.sha256,
            stat_dl:        0
        })
        await commitFile(_file.tmp_path, xfile.sha256, xfile.bytes)
    }

    mongoDocument.type = typeClassify(mongoDocument.files.map(f => f.mime))
    scopelog.debug(`Classified upload type as: ${mongoDocument.type}`)

    await insertUploadDocument(mongoDocument)
    feed_upload_add(mongoDocument)

    scopelog.info(`Upload ${mongoDocument.id_pub} saved to database with ${mongoDocument.files.length} file(s)`)

    return { id: mongoDocument.id_pub, type: mongoDocument.type}
}

/** Inserts a new upload, regenerating `id_pub` on the rare unique-index collision. */
async function insertUploadDocument(mongoDocument: StorageDBUploadInstance): Promise<void> {
    let insertAttempts = 1
    while (true) {
        try {
            await getDB().collection(envs.MDB_COLLECTION_UPLOADS).insertOne(mongoDocument)
            return
        } catch (err: any) {
            if (err?.code === 11000 && insertAttempts++ <= 3) {
                scopelog.warn(`ID collision: ${mongoDocument.id_pub}`)
                mongoDocument.id_pub = idGen()
                continue
            }
            errorFileLogger.error({ err })
            throw Object.assign(new Error("Database error"), { statusCode: 500 })
        }
    }
}

export const NOTE_PREVIEW_LENGTH = 280

/** Card-sized excerpt of a note, so lists never carry the full (up to 100k char) text. */
export function notePreview(text: string): string {
    if (text.length <= NOTE_PREVIEW_LENGTH) return text
    // don't split a surrogate pair at the cut
    const end = /[\uD800-\uDBFF]/.test(text[NOTE_PREVIEW_LENGTH - 1] ?? "") ? NOTE_PREVIEW_LENGTH - 1 : NOTE_PREVIEW_LENGTH
    return text.slice(0, end)
}

async function genSafeID(): Promise<string> {
    // DONE: check for collisions in MongoDB, regenerate if collision occurs
    let id: string = ''
    do {
        if (id) scopelog.debug(`ID collision detected: ${id}. Regenerating...`)
        id = idGen()
    } while (await getDB().collection(envs.MDB_COLLECTION_UPLOADS).findOne({ id_pub: id }))
    return id
}

export function idGen(): string {
    const num_chars = "1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    const format = "NNNXCCCC"
    let result = ""

    for (let i = 0; i < format.length; i++)
        if      (format[i] === "N") result += randomInt(10)
        else if (format[i] === "C") result += chars[randomInt(chars.length)]
        else                        result += num_chars[randomInt(num_chars.length)]

    return result
}

export function typeClassify(mimes: string[]): "files" | "album" | "playlist" {
    const groups = new Set(mimes.map(m => m.split("/")[0]!))
    if (groups.size > 0 && [...groups].every(group => group === "image" || group === "video")) return "album"
    if (groups.size === 1 && groups.has("audio")) return "playlist"
    return "files"
}

/** A multipart part's filename made safe to store: no directories or control characters, at most 255 chars, never empty. */
export function directFilenameClean(raw: string | undefined): string {
    const base = (raw ?? "").split(/[\\/]/).pop() ?? ""
    const clean = base.replace(/[\u0000-\u001f\u007f]/g, "").trim()
    if (clean === "" || clean === "." || clean === "..") return "file"
    return Array.from(clean).slice(0, 255).join("")
}
