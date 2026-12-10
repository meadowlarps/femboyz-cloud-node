import { createHash } from "node:crypto"

/**
 * Build a Content-Disposition value without putting user-controlled Unicode or
 * control characters directly into an HTTP header.
 */
function buildContentDisposition(filename: string, type: "inline" | "attachment"): string {
    const safeFilename = filename
        .toWellFormed()
        .replace(/[\u0000-\u001f\u007f\\/]/g, "_")

    const fallback = safeFilename
        .replace(/[^\x20-\x7e]/gu, "_")
        .replace(/(["])/g, "\\$1")

    const encoded = encodeURIComponent(safeFilename)
        .replace(/['()*]/g, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)

    return `${type}; filename="${fallback}"; filename*=UTF-8''${encoded}`
}

export function inlineContentDisposition(filename: string): string {
    return buildContentDisposition(filename, "inline")
}

/** Forces a save dialog instead of in-browser rendering — used by the `?dl=1` download links. */
export function attachmentContentDisposition(filename: string): string {
    return buildContentDisposition(filename, "attachment")
}

export function parseByteRange(header: string | undefined, size: number): { start: number, end: number } | undefined {
    if (header === undefined) return undefined
    if (!Number.isSafeInteger(size) || size < 0) throw new RangeError("Invalid file size")

    const match = /^bytes=(\d*)-(\d*)$/.exec(header)
    const first = match?.[1]
    const last = match?.[2]
    if (!match || (!first && !last) || size === 0) throw new RangeError("Invalid byte range")

    if (!first) {
        const suffixLength = Number(last)
        if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) throw new RangeError("Invalid byte range")
        return { start: Math.max(0, size - suffixLength), end: size - 1 }
    }

    const start = Number(first)
    const requestedEnd = last ? Number(last) : size - 1
    if (!Number.isSafeInteger(start)
        || !Number.isSafeInteger(requestedEnd)
        || start >= size
        || requestedEnd < start)
        throw new RangeError("Invalid byte range")

    return { start, end: Math.min(requestedEnd, size - 1) }
}

/**
 * Produces a quoted strong ETag derived from SHA-256 without exposing raw internal hashes.
 */
export function strongEtag(seed: string | Buffer): string {
    const digest = createHash("sha256").update(seed).digest("base64url").slice(0, 27)
    return `"${digest}"`
}

function stripWeakPrefix(tag: string): string {
    return tag.startsWith("W/") ? tag.slice(2) : tag
}

/**
 * RFC 9110 §13.1.2 weak comparison for `If-None-Match`.
 */
export function ifNoneMatchMatches(header: string | string[] | undefined, etag: string): boolean {
    if (header === undefined) return false
    const raw = (Array.isArray(header) ? header.join(",") : header).trim()
    if (raw === "") return false
    if (raw === "*") return true

    const target = stripWeakPrefix(etag.trim())
    const tags = raw.match(/(?:W\/)?"[^"]*"/g)
    if (!tags) return false
    return tags.some(tag => stripWeakPrefix(tag) === target)
}

/**
 * RFC 9110 §13.1.5 strong comparison for `If-Range`.
 * Returns `true` when `If-Range` is absent or strongly matches `etag`, meaning `Range` may be honored.
 */
export function ifRangeMatches(header: string | string[] | undefined, etag: string): boolean {
    if (header === undefined) return true
    const raw = (Array.isArray(header) ? header[0] ?? "" : header).trim()
    if (!raw || raw.startsWith("W/") || etag.startsWith("W/")) return false
    return raw === etag
}
