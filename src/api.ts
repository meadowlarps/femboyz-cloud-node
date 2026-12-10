import { ERROR_LOG_PATH, errorFileLogger, scope }       from "./logger.js"
import { shutdownUnexpectedly }                         from "./utils.js"
import { clientStatus, httpError, issueMessage, publicErrorMessage } from "./httpError.js"
import { DirectQuerySchema, NoteUploadSchema, XMetaFilesSchema, type DirectQuery, type XMetaFiles, type StorageDBUploadInstance, type UploadTokenDB } from "./schema.js"
import { receiveUploadReturnID,
    receiveLinkReturnID,
    receiveNoteReturnID,
    notePreview,
    getUploadByID,
    getUploadsByIDs,
    parseUploadIDsQuery,
    getAdminUploadPage,
    deleteUploadByID,
    incrementFileDownload,
    incrementUploadView,
    directFilenameClean }                              from "./uploads.js"
import { createFileReadStream, getIncomingDir, getStorageFree, getStorageLimit, getStorageUsage, isThereEnoughStorageFor, storage_release, storage_reserve } from "./storage.js"
import { parseUploadStream, receiveFileStream, type ReceivedFile } from "./stream.js"
import { adminAuthStatus,
    authBlockRemainingMs,
    clearAuthFailures,
    registerAuthFailure,
    parseAdminQuery }                                   from "./admin.js"
import { buildErrorLogPage, parseErrorLogQuery, readErrorLogTail } from "./errorlog.js"
import { feed_get_all_uploads, feed_query_parse, feed_version } from "./feed.js"
import { createComment, getCommentByID, getCommentsByUploadID, updateCommentReaction } from "./comments.js"
import { token_create,
    token_delete,
    token_find,
    token_header_get,
    token_is_usable,
    token_issuer_get,
    token_log_context,
    token_limits_effective,
    token_limits_info,
    token_list,
    token_release,
    token_reserve,
    token_authlimit,
    token_guess_register,
    token_update,
    token_use_log,
    token_uses_list,
    upload_limits_check,
    type TokenRejectReason }                           from "./tokens.js"
import type { IncomingMessage, OutgoingHttpHeaders }    from "http"
import      fs              from "node:fs/promises"
import type { ContentTypeParserDoneFunction }           from "fastify/types/content-type-parser.js"
import      { filesize }    from "filesize"
import      { ACCOUNTS_ENABLED, envs } from "./config.js"
import      { attachmentContentDisposition, ifNoneMatchMatches, ifRangeMatches, inlineContentDisposition, parseByteRange, strongEtag } from "./httpHeaders.js"
import Fastify, {
    type FastifyError,
    type FastifyInstance,
    type RouteShorthandOptions,
    type FastifyRequest,
    type FastifyReply }     from "fastify"
import cors from "@fastify/cors"
import multipart from "@fastify/multipart"
import { account_routes_register } from "./accountApi.js"
import { sharexConfig, sharexFilename } from "./sharex.js"
                
declare module "fastify" {
    interface FastifyRequest {
        xmeta?: XMetaFiles
        upload_token?: UploadTokenDB
        storage_reserved?: number
        direct?: DirectQuery & { max_bytes: number }
    }
}

const scopelog = scope("api")
// "loopback" covers 127.0.0.1/8 and ::1 — nginx and the SSR layer both sit on localhost, and
// resolving "localhost" to ::1 would otherwise make the forwarded client IP silently ignored.
const server: FastifyInstance = Fastify({ logger: false, trustProxy: "loopback" })
const PORT = envs.PORT


export async function startServer() {
    scopelog.info("Starting server...")

    await server.register(cors, {
        origin: envs.CORS_ORIGIN === "*" ? true : (envs.CORS_ORIGIN ?? false),
        methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
    })

    server.setErrorHandler(errorHandler)
    server.setNotFoundHandler(notFoundHandler)
    server.addContentTypeParser("application/octet-stream", 
        udstreamContentTypeParser)                                  // Custom content type parser for raw binary data
    server.addHook("onRequest", onRequestHook)                      // Log incoming requests
    server.get("/ping", pongHandler)                                // Serve: Pong
    server.get("/", rootHandler)                                    // Serve: Home page route
    server.get("/api/v2/feed", feed_handle)                          // Serve: Paginated public upload feed
    server.post("/api/v2/viewed/:id", viewedUploadHandler)          // Count: Interactive upload view
    server.get("/api/v2/uploads", uploadsBatchHandler)              // Serve: Several uploads' JSON in one request
    server.get("/api/v2/admin/uploads", { preHandler: adminAuthHandler }, adminUploadsHandler)
    server.delete("/api/v2/admin/uploads/:id", { preHandler: adminAuthHandler }, adminDeleteUploadHandler)
    server.get("/api/v2/admin/logs", { preHandler: adminAuthHandler }, adminLogsHandler)
    server.get("/api/v2/admin/tokens", { preHandler: adminAuthHandler }, admin_tokens_list_handle)
    server.post("/api/v2/admin/tokens", { preHandler: adminAuthHandler }, admin_tokens_create_handle)
    server.patch("/api/v2/admin/tokens/:id", { preHandler: adminAuthHandler }, admin_tokens_update_handle)
    server.delete("/api/v2/admin/tokens/:id", { preHandler: adminAuthHandler }, admin_tokens_delete_handle)
    server.get("/api/v2/admin/tokens/:id/uses", { preHandler: adminAuthHandler }, admin_tokens_uses_handle)
    server.post("/api/v2/uploads/:uploadId/comments", createCommentHandler)
    server.get("/api/v2/uploads/:uploadId/comments", getUploadCommentsHandler)
    server.put("/api/v2/comments/:commentId/reactions", updateCommentReactionHandler)
    server.get("/api/v2/comments/:commentId", getCommentHandler)
    server.get("/:id", getUploadHandler)                            // Serve: Route to handle fetching an upload by its ID
    server.get("/:id/:fid", getUploadHandler)                       // Serve: Route to specific file of :id upload
    server.get("/api/v2/maxfsize", askMaxFileUploadSizeHandler)     // Serve: Route to check how large file the server can accept
    server.post("/api/v2/ulink", ulinkVal, ulinkHandler)            // Receive: Route to handle receiving a new upload link
    server.post("/api/v2/unote", unoteVal, unoteHandler)            // Receive: Route to handle receiving a new text note
    server.post("/api/v2/udstream", udstreamVal, udstreamHandler)   // Receive: Route to handle receiving a new upload file stream
    await server.register(async scoped => {                         // multipart parsing stays scoped to this one route
        await scoped.register(multipart, { throwFileSizeLimit: false })
        scoped.post("/api/v2/direct", directVal, directHandler)     // Receive: one multipart file, for ShareX and other screenshot tools
    })
    server.get("/api/v2/direct/sharex.sxcu", sharexConfigHandler)   // Serve: ShareX uploader config for /api/v2/direct
    if (ACCOUNTS_ENABLED)
        await account_routes_register(server, adminAuthHandler)    // femboyz accounts: /oidc/*, /api/v2/account/*, admin account routes

    try {
        await server.listen({ port: PORT })
        scopelog.info(`Server started on port ${PORT}`)
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        scopelog.error(message)
        shutdownUnexpectedly()
    }
}

function notFoundHandler(request: FastifyRequest, reply: FastifyReply) {
    scopelog.warn("404 — route not found")
    reply.status(404).send({ error: "There's nothing at this address." })
}

async function pongHandler(request: FastifyRequest, reply: FastifyReply) {
    reply.send({ message: "pong" })
}

async function rootHandler(request: FastifyRequest, reply: FastifyReply) {
    reply.send({ message: "Hello, World!" })
}

export async function feed_handle(request: FastifyRequest, reply: FastifyReply) {
    const range = feed_query_parse(request.query)
    const base_url = (envs.BASE_URL ?? `${request.protocol}://${request.hostname}`).replace(/\/$/, "")
    const etag = strongEtag(`feed:${feed_version()}:${range.start}:${range.end}:${base_url}`)

    reply
        .header("Cache-Control", "public, no-cache")
        .header("ETag", etag)

    if (ifNoneMatchMatches(request.headers?.["if-none-match"], etag))
        return reply.status(304).send()

    const all_uploads = feed_get_all_uploads()
    const items = all_uploads.slice(range.start, range.end).map(upload => {
        const common = {
            id: upload.id_pub,
            type: upload.type,
            meta: upload.meta,
            views: upload.stat.views,
            when: upload.when
        }

        if (upload.type === "link")
            return { ...common, files: [], link: upload.link.redir }
        if (upload.type === "note")
            return { ...common, files: [], note_preview: notePreview(upload.note.text), note_length: upload.note.text.length }

        return {
            ...common,
            files: upload.files.map((file, index) => ({
                index,
                filename: file.filename,
                size: file.size,
                mime: file.mime,
                url: `${base_url}/${upload.id_pub}/${index}`,
                stat_dl: file.stat_dl
            }))
        }
    })

    reply.send({
        items,
        start: range.start,
        end: range.end,
        total: all_uploads.length,
        has_more: range.end < all_uploads.length
    })
}

/**
 * Public JSON descriptor of an upload, as returned by `GET /:id` with `Accept: application/json`.
 * Notes carry their full text only when `fullNote` is set; lists get the preview alone.
 */
function uploadToJSON(upload: StorageDBUploadInstance, baseUrl: string, fullNote = false) {
    const common = {
        id: upload.id_pub,
        type: upload.type,
        public: upload.public,
        meta: upload.meta,
        views: upload.stat.views,
        when: upload.when
    }

    if (upload.type === "link")
        return { ...common, files: [], link: upload.link.redir }
    if (upload.type === "note")
        return {
            ...common,
            files: [],
            note_preview: notePreview(upload.note.text),
            note_length: upload.note.text.length,
            ...(fullNote ? { note: upload.note.text } : {})
        }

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
}

export async function uploadsBatchHandler(request: FastifyRequest, reply: FastifyReply) {
    const ids = parseUploadIDsQuery(request.query)
    const baseUrl = envs.BASE_URL ?? `${request.protocol}://${request.hostname}`
    const byId = new Map((await getUploadsByIDs(ids)).map(upload => [upload.id_pub, upload]))
    const items = []
    const missing = []
    for (const id of ids) {
        const upload = byId.get(id)
        if (upload) items.push(uploadToJSON(upload, baseUrl))
        else missing.push(id)
    }
    return sendWithEtag(request, reply, {
        body: JSON.stringify({ items, missing }),
        contentType: "application/json; charset=utf-8",
        cacheControl: "private, no-cache",
        etagPrefix: "uploads"
    })
}

export async function viewedUploadHandler(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    if (!await incrementUploadView(id))
        throw httpError(404, UPLOAD_NOT_FOUND)
    reply.status(204).send()
}

export async function createCommentHandler(request: FastifyRequest, reply: FastifyReply) {
    const { uploadId } = request.params as { uploadId: string }
    reply.status(201).send(await createComment(request, uploadId))
}

export async function getUploadCommentsHandler(request: FastifyRequest, reply: FastifyReply) {
    const { uploadId } = request.params as { uploadId: string }
    const comments = await getCommentsByUploadID(uploadId)
    if (!comments)
        throw httpError(404, UPLOAD_NOT_FOUND)
    const etag = strongEtag(`comments:${uploadId}:${JSON.stringify(comments)}`)
    reply
        .header("Cache-Control", "public, no-cache")
        .header("ETag", etag)
    if (ifNoneMatchMatches(request.headers?.["if-none-match"], etag))
        return reply.status(304).send()
    return reply.send(comments)
}

export async function getCommentHandler(request: FastifyRequest, reply: FastifyReply) {
    const { commentId } = request.params as { commentId: string }
    const comment = await getCommentByID(commentId)
    if (!comment)
        throw httpError(404, "Comment not found.")
    reply.send(comment)
}

export async function updateCommentReactionHandler(request: FastifyRequest, reply: FastifyReply) {
    const { commentId } = request.params as { commentId: string }
    reply.send(await updateCommentReaction(request, commentId))
}

export async function adminAuthHandler(request: FastifyRequest, reply: FastifyReply) {
    reply.header("Cache-Control", "no-store")

    const blockedMs = authBlockRemainingMs(request.ip)
    if (blockedMs > 0) {
        reply.header("Retry-After", String(Math.ceil(blockedMs / 1000)))
        throw httpError(429, "Too many wrong admin keys.")
    }

    const status = adminAuthStatus(request.headers.authorization, envs.AUTH_ADMIN_KEY)
    if (status === 503)
        throw httpError(503, "AUTH_ADMIN_KEY isn't configured.")
    if (status === 401) {
        const { blocked, blockedUntil } = registerAuthFailure(request.ip)
        if (blocked) {
            const summary = `Admin auth blocked - ip "${request.ip}" exceeded ${envs.AUTH_ADMIN_MAX_FAILS} failed attempts, `
                + `blocked until ${new Date(blockedUntil).toISOString()} - ua "${request.headers["user-agent"] ?? "unknown"}"`
            scopelog.warn(summary)
            errorFileLogger.error(summary)
        }
        throw httpError(401, "Wrong admin key.")
    }
    clearAuthFailures(request.ip)
}

async function adminUploadsHandler(request: FastifyRequest, reply: FastifyReply) {
    const query = parseAdminQuery(request.query)
    const baseUrl = envs.BASE_URL ?? `${request.protocol}://${request.hostname}`
    const uploads = await getAdminUploadPage(query, baseUrl)
    const usedBytes = getStorageUsage()
    const limitBytes = getStorageLimit()
    reply.send({
        ...uploads,
        storage: { usedBytes, limitBytes, freeBytes: Math.max(0, limitBytes - usedBytes) }
    })
}

async function adminDeleteUploadHandler(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const result = await deleteUploadByID(id)
    if (!result) throw httpError(404, UPLOAD_NOT_FOUND)
    reply.send(result)
}

async function adminLogsHandler(request: FastifyRequest, reply: FastifyReply) {
    const query = parseErrorLogQuery(request.query)
    const tail = await readErrorLogTail(ERROR_LOG_PATH)
    reply.send(buildErrorLogPage(query, tail))
}

async function admin_tokens_list_handle(request: FastifyRequest, reply: FastifyReply) {
    reply.send(await token_list())
}

async function admin_tokens_create_handle(request: FastifyRequest, reply: FastifyReply) {
    const result = await token_create(request.body)
    // sent directly: errorHandler would flatten 409 into a generic "Bad request"
    if (!result.ok) return reply.status(409).send({ error: "Token value already taken." })
    reply.status(201).send(result.token)
}

async function admin_tokens_update_handle(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const token = await token_update(id, request.body)
    if (!token) throw httpError(404, "Token not found.")
    reply.send(token)
}

async function admin_tokens_delete_handle(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    if (!await token_delete(id)) throw httpError(404, "Token not found.")
    reply.send({ deleted: true, id })
}

async function admin_tokens_uses_handle(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    reply.send(await token_uses_list(id, request.query))
}

export async function getUploadHandler(request: FastifyRequest, reply: FastifyReply) {
    const { id, fid } = request.params as { id: string; fid?: string }

    const upload = await getUploadByID(id)
    if (!upload) throw httpError(404, UPLOAD_NOT_FOUND)

    if (fid !== undefined) {
        if (upload.type === "link" || upload.type === "note") throw httpError(404, "Upload has no files.")
        const fidNum = parseInt(fid, 10)
        if (isNaN(fidNum) || fidNum < 0) throw httpError(400, "Invalid file index.")
        const file = upload.files[fidNum]
        if (!file) throw httpError(404, "File not found.")

        const { dl } = request.query as { dl?: string }
        const wantsDownload = dl === "1"

        reply
            .header("Content-Type", file.mime)
            .header("Content-Disposition", wantsDownload
                ? attachmentContentDisposition(file.filename)
                : inlineContentDisposition(file.filename))
            .header("Content-Security-Policy", "sandbox")
            .header("X-Content-Type-Options", "nosniff")
            .header("Accept-Ranges", "bytes")

        // Inline file payloads are immutable once uploaded; `?dl=1` bypasses caching so
        // explicit downloads stay counted and don't bloat browser caches with large archives.
        let etag: string | undefined
        if (wantsDownload) {
            reply.header("Cache-Control", "no-store")
        } else {
            etag = strongEtag(`file:${id}:${fidNum}:${file.hashkey256}`)
            reply
                .header("Cache-Control", `${upload.public ? "public" : "private"}, max-age=31536000, immutable, no-transform`)
                .header("ETag", etag)

            if (!request.headers.range && ifNoneMatchMatches(request.headers["if-none-match"], etag))
                return reply.status(304).send()
        }

        const rangeHeader = etag && !ifRangeMatches(request.headers["if-range"], etag)
            ? undefined
            : request.headers.range

        let range
        try {
            range = parseByteRange(rangeHeader, file.size)
        } catch (err) {
            if (!(err instanceof RangeError)) throw err
            return reply
                .status(416)
                .header("Content-Range", `bytes */${file.size}`)
                .send()
        }

        reply.header("Content-Length", String(range ? range.end - range.start + 1 : file.size))

        if (range)
            reply.status(206).header("Content-Range", `bytes ${range.start}-${range.end}/${file.size}`)

        if (request.method === "HEAD") {
            reply.hijack()
            reply.raw.writeHead(reply.statusCode, reply.getHeaders() as OutgoingHttpHeaders)
            reply.raw.end()
            return reply
        }

        // Only whole-file download requests count — ranged reads are seeks or resumed transfers.
        if (wantsDownload && !range) void incrementFileDownload(id, fidNum)

        return reply.send(createFileReadStream(file.hashkey256, range))
    }

    const baseUrl = envs.BASE_URL ?? `${request.protocol}://${request.hostname}`
    const siteName = envs.SITE_NAME
    const accept = request.headers.accept ?? ""
    const cacheControl = `${upload.public ? "public" : "private"}, no-cache`
    reply.header("Vary", "Accept")

    if (accept.includes("application/json")) {
        return sendWithEtag(request, reply, {
            body: JSON.stringify(uploadToJSON(upload, baseUrl, true)),
            contentType: "application/json; charset=utf-8",
            cacheControl,
            etagPrefix: `upload-json:${id}`
        })
    }

    if (upload.type === "link")
        return reply.header("Cache-Control", "private, no-cache").redirect(upload.link.redir)

    if (upload.type === "note") {
        if (accept.includes("text/plain") && !accept.includes("text/html")) {
            return sendWithEtag(request, reply, {
                body: upload.note.text,
                contentType: "text/plain; charset=utf-8",
                cacheControl,
                etagPrefix: `upload-note-text:${id}`
            })
        }
        return sendWithEtag(request, reply, {
            body: buildNotePage(upload, id, baseUrl, siteName),
            contentType: "text/html; charset=utf-8",
            cacheControl,
            etagPrefix: `upload-note-html:${id}`
        })
    }

    if (accept.includes("text/plain") && !accept.includes("text/html")) {
        const title = upload.meta.title || id
        const count = upload.files.length
        let text: string
        if (upload.type === "album") {
            const mediaGroups = new Set(upload.files.map(file => file.mime.split("/")[0]))
            const kind = mediaGroups.size === 1
                ? (mediaGroups.has("image") ? "image" : "video")
                : "media item"
            text = `${title}\n${count} ${kind}${count !== 1 ? "s" : ""} via ${siteName}`
        } else if (upload.type === "playlist") {
            text = `${title}\nPlaylist via ${baseUrl} (${count} audio${count !== 1 ? "s" : ""})`
        } else {
            text = `${title}\n${count} file${count !== 1 ? "s" : ""} via ${siteName}`
        }
        return sendWithEtag(request, reply, {
            body: text,
            contentType: "text/plain; charset=utf-8",
            cacheControl,
            etagPrefix: `upload-text:${id}`
        })
    }

    return sendWithEtag(request, reply, {
        body: buildUploadPage(upload, id, baseUrl, siteName),
        contentType: "text/html; charset=utf-8",
        cacheControl,
        etagPrefix: `upload-html:${id}`
    })
}

async function ulinkHandler(request: FastifyRequest, reply: FastifyReply) {
    const id = await receiveLinkReturnID(request)

    reply.send({ message: "Ulink successful", id: id })
}

async function unoteHandler(request: FastifyRequest, reply: FastifyReply) {
    const result = NoteUploadSchema.safeParse(request.body)
    if (!result.success)
        throw httpError(400, issueMessage(result.error.issues, NOTE_LABELS, "Invalid note."), JSON.stringify(result.error.issues))
    const id = await receiveNoteReturnID(request, result.data)

    reply.send({ message: "Unote successful", id: id })
}

async function udstreamHandler(request: FastifyRequest, reply: FastifyReply) {
    const xmeta = request.xmeta!
    const token = request.upload_token
    const declared_bytes = xmeta.files.reduce((sum, file) => sum + file.bytes, 0)
    const { upl, total_bytes } = await upload_settle(request, xmeta.files.length, declared_bytes, async temp => {
        const parsed = await parseUploadStream(request.body as AsyncIterable<unknown>, xmeta, getIncomingDir())
        temp.push(...parsed.files)
        const upl = await receiveUploadReturnID(request, xmeta, parsed.files, token?.id_token)
        return { upl, files: xmeta.files.length, total_bytes: parsed.total_bytes }
    })
    scopelog.info(
        `Received upload: '${xmeta.meta.title}' (${xmeta.files.length} files `
        + `total ${filesize(total_bytes)}) from ${request.ip}${token ? ` with token ${token.id_token}` : ""}`)
    reply.status(200).send(upl)
}

// schema/frontend_direct_upload.md
async function directHandler(request: FastifyRequest, reply: FastifyReply) {
    const direct = request.direct!
    const declared_bytes = parseInt(request.headers["content-length"] as string)
    const { upl, filename, total_bytes } = await upload_settle(request, 1, declared_bytes, async temp => {
        if (!request.isMultipart())
            throw httpError(415, "Send the file as multipart/form-data.")
        const part = await request.file({ limits: { fileSize: direct.max_bytes, files: 1, fields: 20, fieldSize: 4096 } })
        if (!part) throw httpError(400, "No file in the upload.")
        const filename = directFilenameClean(part.filename)
        const file = await receiveFileStream(part.file, getIncomingDir())
        temp.push(file)
        if (part.file.truncated)
            throw httpError(413, `"${filename}" is too large (max ${filesize(direct.max_bytes)}).`)
        if (file.bytes < (envs.MIN_FILE_SIZE || 0))
            throw httpError(400, "Upload is below the minimum size.")
        const xmeta: XMetaFiles = {
            type: "files",
            is_public: direct.public,
            meta: { title: direct.title, desc: "" },
            files: [{ filename, sha256: file.sha256, bytes: file.bytes }]
        }
        const upl = await receiveUploadReturnID(request, xmeta, [file])
        return { upl, filename, files: 1, total_bytes: file.bytes }
    })
    scopelog.info(`Received direct upload: '${filename}' (${filesize(total_bytes)}) from ${request.ip}`)
    const base_url = publicBaseUrl(request)
    reply.status(200).send({ id: upl.id, type: upl.type, url: `${base_url}/${upl.id}`, raw_url: `${base_url}/${upl.id}/0` })
}

export async function sharexConfigHandler(request: FastifyRequest, reply: FastifyReply) {
    reply.header("Content-Disposition", attachmentContentDisposition(sharexFilename(envs.SITE_NAME)))
    return sendWithEtag(request, reply, {
        body: JSON.stringify(sharexConfig(publicBaseUrl(request), envs.SITE_NAME), null, 2),
        contentType: "application/json; charset=utf-8",
        cacheControl: "public, max-age=3600",
        etagPrefix: "sharex"
    })
}

function sendWithEtag(
    request: FastifyRequest,
    reply: FastifyReply,
    options: { body: string, contentType: string, cacheControl: string, etagPrefix: string }
) {
    const etag = strongEtag(`${options.etagPrefix}:${options.body}`)
    reply
        .header("Cache-Control", options.cacheControl)
        .header("ETag", etag)

    if (ifNoneMatchMatches(request.headers?.["if-none-match"], etag))
        return reply.status(304).send()

    return reply.type(options.contentType).send(options.body)
}

function publicBaseUrl(request: FastifyRequest): string {
    return (envs.BASE_URL ?? `${request.protocol}://${request.hostname}`).replace(/\/$/, "")
}

// ---- UPLOAD ADMISSION (udstream; direct uses the storage and settle steps) ----

/** Spends one use of the request's X-Upload-Token, if it sent one, onto `request.upload_token`. Returns the reply when the token is refused. */
async function upload_token_admit(request: FastifyRequest, reply: FastifyReply, files: number, bytes: number): Promise<FastifyReply | null> {
    const supplied = token_header_get(request)
    if (supplied === undefined) return null
    const blocked = token_reply_blocked(request, reply)
    if (blocked) return blocked
    const reserved = await token_reserve(supplied)
    if (!reserved.ok) {
        token_guess_register(token_issuer_get(request), reserved.reason)
        await token_use_log({
            id_token: reserved.id_token, outcome: "rejected", reason: reserved.reason,
            files, bytes, ...token_log_context(request)
        })
        return token_reply_rejected(reply, reserved.reason)
    }
    request.upload_token = reserved.token
    return null
}

/** Refuses an admitted upload before its body is read, giving back the token use it spent. */
async function upload_refuse(request: FastifyRequest, status: number, message: string, files: number, bytes: number): Promise<never> {
    if (request.upload_token) {
        await token_release(request.upload_token.id_token)
        await token_use_log({
            id_token: request.upload_token.id_token, outcome: "rejected", reason: message,
            files, bytes, ...token_log_context(request)
        })
    }
    throw httpError(status, message)
}

/** Claims the request's Content-Length of storage, so concurrent uploads can't overbook it. */
async function upload_storage_reserve(request: FastifyRequest, files: number, bytes: number): Promise<void> {
    const reserve_bytes = parseInt(request.headers["content-length"] as string)
    if (!storage_reserve(reserve_bytes))
        await upload_refuse(request, 507, STORAGE_FULL, files, bytes)
    request.storage_reserved = reserve_bytes
}

/**
 * Runs an admitted upload's receive step. On failure it gives back the token use and logs why; either way it frees the
 * storage reservation and removes temp files the step pushed onto `temp` that weren't committed.
 */
async function upload_settle<T extends { upl: { id: string, type: string }, files: number, total_bytes: number }>(
    request: FastifyRequest,
    declared_files: number,
    declared_bytes: number,
    receive: (temp: ReceivedFile[]) => Promise<T>
): Promise<T> {
    const token = request.upload_token
    const temp: ReceivedFile[] = []
    let result: T
    try {
        result = await receive(temp)
    } catch (err) {
        if (token) {
            // the use was reserved in preHandler — give it back, the upload never landed
            await token_release(token.id_token)
            await token_use_log({
                id_token: token.id_token, outcome: "failed", reason: err instanceof Error ? err.message : String(err),
                files: declared_files, bytes: declared_bytes, ...token_log_context(request)
            })
        }
        throw err
    } finally {
        storage_release(request.storage_reserved ?? 0)
        // committed files were already renamed away; this only catches leftovers from a failed commit
        await Promise.all(temp.map(f => fs.rm(f.tmp_path, { force: true }).catch(() => {})))
    }
    if (token)
        await token_use_log({
            id_token: token.id_token, outcome: "ok", id_upload_pub: result.upl.id,
            files: result.files, bytes: result.total_bytes, ...token_log_context(request)
        })
    return result
}

export async function askMaxFileUploadSizeHandler(request: FastifyRequest, reply: FastifyReply) {
    reply.header("Vary", "X-Upload-Token")
    const supplied = token_header_get(request)
    let token: UploadTokenDB | null = null
    if (supplied !== undefined) {
        const blocked = token_reply_blocked(request, reply)
        if (blocked) return blocked
        token = await token_find(supplied)
        const reason = token ? token_is_usable(token) : "unknown"
        if (reason) {
            token_guess_register(token_issuer_get(request), reason)
            await token_use_log({
                id_token: token?.id_token ?? "unknown", outcome: "rejected", reason: `prerequest: ${reason}`,
                files: 0, bytes: 0, ...token_log_context(request)
            })
            return token_reply_rejected(reply, reason)
        }
    }

    const limits = token_limits_effective(token, getStorageFree())
    const payload = {
        maxsize: limits.max_bytes_total,
        maxsizeperfile: limits.max_bytes_per_file,
        maxcount: limits.max_files,
        max_title_length: envs.MAX_TITLE_LENGTH_PER_UPLOAD,
        max_desc_length: envs.MAX_DESC_LENGTH_PER_UPLOAD,
        max_note_length: envs.MAX_NOTE_LENGTH,
        ...(token ? { token: token_limits_info(token) } : {})
    }
    if (token)
        return reply.status(200).header("Cache-Control", "no-store").send(payload)

    return sendWithEtag(request, reply, {
        body: JSON.stringify(payload),
        contentType: "application/json; charset=utf-8",
        cacheControl: "public, no-cache",
        etagPrefix: "maxfsize"
    })
}

// Checked before any token lookup, so a blocked IP learns nothing more about which tokens exist.
function token_reply_blocked(request: FastifyRequest, reply: FastifyReply) {
    const blocked_ms = token_authlimit.block_remaining_ms(request.ip)
    if (blocked_ms <= 0) return null
    return reply
        .status(429)
        .header("Retry-After", String(Math.ceil(blocked_ms / 1000)))
        .header("Cache-Control", "no-store")
        .send({ error: "Too many wrong tokens." })
}

// Token rejections skip errorHandler on purpose: the client needs the reason, and token_use_log already wrote it down.
function token_reply_rejected(reply: FastifyReply, reason: TokenRejectReason) {
    return reply.status(403).header("Cache-Control", "no-store").send({ error: TOKEN_REJECT_MESSAGES[reason] })
}

// ---- UPLOAD PAGE ----

type FilesUpload = Extract<StorageDBUploadInstance, { type: "files" | "album" | "playlist" }>

function buildUploadPage(upload: FilesUpload, id: string, baseUrl: string, siteName: string): string {
    const title = upload.meta.title || id
    const desc  = upload.meta.desc
    const count = upload.files.length
    const previewImageIndex = upload.type === "album"
        ? upload.files.findIndex(file => file.mime.startsWith("image/"))
        : -1
    const previewImage = upload.files[previewImageIndex]

    let ogTags = `<meta property="og:title" content="${escapeHtml(title)}">\n  `
    ogTags    += `<meta property="og:url" content="${baseUrl}/${id}">\n  `

    if (previewImage) {
        const imgUrl = `${baseUrl}/${id}/${previewImageIndex}`
        if (previewImage.mime === "image/gif") {
            ogTags += `<meta property="og:type" content="video.other">\n  `
            ogTags += `<meta property="og:image" content="${imgUrl}">\n  `
            ogTags += `<meta property="og:video" content="${imgUrl}">\n  `
            ogTags += `<meta property="og:video:type" content="image/gif">\n  `
        } else {
            ogTags += `<meta property="og:type" content="website">\n  `
            ogTags += `<meta property="og:image" content="${imgUrl}">\n  `
            ogTags += `<meta property="og:image:type" content="${escapeHtml(previewImage.mime)}">\n  `
        }
    } else {
        ogTags += `<meta property="og:type" content="website">\n  `
        ogTags += `<meta property="og:description" content="${count} file${count !== 1 ? "s" : ""} via ${siteName}">\n  `
    }

    const items = upload.files
        .map((f, i) => `    <li><a href="${baseUrl}/${id}/${i}">${escapeHtml(f.filename)}</a> — ${escapeHtml(f.mime)}, ${filesize(f.size)}</li>`)
        .join("\n")

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${ogTags}<title>${escapeHtml(title)}</title>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  ${desc ? `<p>${escapeHtml(desc)}</p>` : ""}
  <ul>
${items}
  </ul>
</body>
</html>`
}

type NoteUploadDB = Extract<StorageDBUploadInstance, { type: "note" }>

function buildNotePage(upload: NoteUploadDB, id: string, baseUrl: string, siteName: string): string {
    const title = upload.meta.title || id
    const excerpt = notePreview(upload.note.text).replace(/\s+/g, " ").trim()

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:url" content="${baseUrl}/${id}">
  <meta property="og:type" content="article">
  <meta property="og:description" content="${escapeHtml(excerpt || `Note via ${siteName}`)}">
  <title>${escapeHtml(title)}</title>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <pre style="white-space: pre-wrap">${escapeHtml(upload.note.text)}</pre>
</body>
</html>`
}

function escapeHtml(str: string): string {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
}

// ---- HELPERS ----

const UPLOAD_NOT_FOUND = "Upload not found."
const STORAGE_FULL = "Server storage is full."

const TOKEN_REJECT_MESSAGES: Record<TokenRejectReason, string> = {
    unknown: "Unknown token.",
    revoked: "Token revoked.",
    expired: "Token expired.",
    exhausted: "Token used up."
}

const NOTE_LABELS = { "meta.title": "Title", text: "Note" }
const XMETA_LABELS = {
    "meta.title": "Title",
    "meta.desc": "Description",
    files: "File list",
    "files.*.filename": "File name",
    "files.*.sha256": "File hash",
    "files.*.bytes": "File size"
}

const ulinkVal: RouteShorthandOptions = {
    schema: {
        body: { 
            type: "object",
            required: ["type", "link"],
            properties: {
                type: { type: "string", const: "link" },
                link: { type: "string", format: "uri", pattern: "^(https?://|www\\.)" }
            }
        }
    }
}

const unoteVal: RouteShorthandOptions = {
    // 100k chars can reach ~600 KB of JSON once escaped; content is validated by NoteUploadSchema in the handler
    bodyLimit: 2 * 1024 * 1024,
    schema: {
        body: {
            type: "object",
            required: ["type", "text"],
            properties: {
                type: { type: "string", const: "note" },
                text: { type: "string" }
            }
        }
    }
}

const udstreamVal: RouteShorthandOptions = {
    schema: {
        headers: {
            type: "object",
            required: ["x-meta", "content-type", "content-length"],
            properties: {
                "content-type": { type: "string", const: "application/octet-stream" },
                "content-length": { type: "integer", minimum: envs.MIN_FILE_SIZE || 0 },
                "x-meta": { type: "string" }
            }
        }
    },
    preHandler: async (request: FastifyRequest, reply: FastifyReply) => {
        // changed x-meta header from stringfied JSON to base64 encoded JSON 
        // to avoid issues with special characters in headers and to allow larger metadata
        if (!isThereEnoughStorageFor(parseInt(request.headers["content-length"] as string)))
            throw httpError(507, STORAGE_FULL)

        const raw = Buffer.from(request.headers["x-meta"] as string, "base64").toString("utf-8")

        let parsed: string
        try { parsed = JSON.parse(raw) }
        catch { throw httpError(400, "X-Meta header isn't valid JSON.", raw.slice(0, 500)) }

        const result = XMetaFilesSchema.safeParse(parsed)
        if (!result.success)
            throw httpError(400, issueMessage(result.error.issues, XMETA_LABELS, "Invalid X-Meta header."),
                JSON.stringify(result.error.issues))
        const xmeta = result.data
        const declared_bytes = xmeta.files.reduce((sum, file) => sum + file.bytes, 0)

        const rejected = await upload_token_admit(request, reply, xmeta.files.length, declared_bytes)
        if (rejected) return rejected

        const violation = upload_limits_check(xmeta.files, token_limits_effective(request.upload_token ?? null, getStorageFree()))
        if (violation) await upload_refuse(request, 413, violation, xmeta.files.length, declared_bytes)

        await upload_storage_reserve(request, xmeta.files.length, declared_bytes)
        request.xmeta = xmeta
    }
}

// Room for the multipart boundaries and part headers around the file, so Content-Length alone can reject an oversized upload early.
const DIRECT_MULTIPART_SLACK = 64 * 1024
const DIRECT_LABELS = { title: "Title" }

const directVal: RouteShorthandOptions = {
    schema: {
        headers: {
            type: "object",
            required: ["content-length"],
            properties: { "content-length": { type: "integer", minimum: 1 } }
        }
    },
    preHandler: async (request: FastifyRequest) => {
        const query = DirectQuerySchema.safeParse(request.query)
        if (!query.success)
            throw httpError(400, issueMessage(query.error.issues, DIRECT_LABELS, "Invalid query. Use public=0|1 and title=…"),
                JSON.stringify(query.error.issues))

        const length = parseInt(request.headers["content-length"] as string)
        if (!isThereEnoughStorageFor(length))
            throw httpError(507, STORAGE_FULL)

        // a fixed cap for screenshots: X-Upload-Token is ignored here, so no token can raise it.
        // The file's own size is only known once it's streamed; the handler enforces max_bytes exactly.
        const max_bytes = Math.min(envs.DIRECT_MAX_FILE_SIZE, getStorageFree())
        if (length > max_bytes + DIRECT_MULTIPART_SLACK)
            throw httpError(413, `File too large (max ${filesize(max_bytes)}).`)

        await upload_storage_reserve(request, 1, length)
        request.direct = { ...query.data, max_bytes }
    }
}

async function onRequestHook(request: FastifyRequest, reply: FastifyReply) {
    scopelog.debug(`Received request: ${request.method} ${request.url} from ${request.ip}`)
}

function errorHandler(err: FastifyError, request: FastifyRequest, reply: FastifyReply) {
    const status = err.statusCode ?? 500
    // looks ugly af but idk how to make this cleaner
    status < 500 ? scopelog.warn(`${status} — ${err.message} from ${request.ip}`) : scopelog.error(`${status} — ${err.message} from ${request.ip}`)
    errorFileLogger.error({ err }, `${err.message} - "${status}" on "${request.method}" "${request.url}" from "${request.ip}"`)

    reply.status(clientStatus(status)).send({ error: publicErrorMessage(err, status) })
}

function udstreamContentTypeParser(request: FastifyRequest, payload: IncomingMessage, done: ContentTypeParserDoneFunction) {
    done(null, payload) // Pass the raw buffer to the route handler
}
