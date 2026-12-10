import type { RequestHandler } from './$types'
import { error } from '@sveltejs/kit'
import { env } from '$env/dynamic/private'
import { read } from '$app/server'
import regularFontUrl from '$lib/server/upload/assets/DejaVuSans.ttf?url'
import boldFontUrl from '$lib/server/upload/assets/DejaVuSans-Bold.ttf?url'
import { fetchUpload, type FileData, type UploadData } from '$lib/upload/downloader'
import { ApiError, errorText } from '$lib/apiError'
import {
    MAX_OG_SOURCE_BYTES,
    canNormalizeLeadImage,
    normalizeLeadImage,
    renderOgCard,
    selectLeadImage
} from '$lib/upload/ogCard'
import { hasGeneratedCard, OG_CARD_VERSION } from '$lib/upload/preview'
import { forwardedHeaders } from '$lib/upload/forwarded'
import { extractVideoFrame } from '$lib/server/upload/videoFrame'

// Keep font loading local and reuse the buffers across preview requests.
let fonts: Promise<[
    { name: string, data: ArrayBuffer, weight: 400 },
    { name: string, data: ArrayBuffer, weight: 700 }
]> | undefined

function loadFonts() {
    return fonts ??= Promise.all([
        read(regularFontUrl).arrayBuffer(),
        read(boldFontUrl).arrayBuffer()
    ]).then(([regular, bold]) => [
        { name: 'DejaVu Sans', data: regular, weight: 400 },
        { name: 'DejaVu Sans', data: bold, weight: 700 }
    ])
}

function rawFileUrl(upload: UploadData, file: FileData, apiEndpoint: string): string {
    return apiEndpoint
        ? `${apiEndpoint.replace(/\/$/, '')}/${upload.id}/${file.index}`
        : file.url
}

async function loadLeadMedia(
    upload: UploadData,
    apiEndpoint: string,
    fetcher: typeof fetch,
    forwarded: Record<string, string> = {}
): Promise<string | null> {
    const lead = selectLeadImage(upload)
    if (!lead) {
        const first = upload.type === 'album' ? upload.files[0] : undefined
        return first?.mime.toLowerCase().startsWith('video/')
            ? extractVideoFrame(rawFileUrl(upload, first, apiEndpoint))
            : null
    }
    if (!canNormalizeLeadImage(lead)) return null

    try {
        const response = await fetcher(rawFileUrl(upload, lead, apiEndpoint), { headers: forwarded })
        if (!response.ok) return null

        const contentLength = Number(response.headers.get('content-length'))
        if (Number.isFinite(contentLength) && contentLength > MAX_OG_SOURCE_BYTES) return null

        const bytes = await response.arrayBuffer()
        if (bytes.byteLength > MAX_OG_SOURCE_BYTES) return null
        return normalizeLeadImage(bytes)
    } catch {
        return null
    }
}

const OG_CACHE_CONTROL = 'public, max-age=31536000, immutable, no-transform'

function matchesIfNoneMatch(header: string | null, etag: string): boolean {
    if (!header) return false
    const trimmed = header.trim()
    if (trimmed === '*') return true
    const target = etag.replace(/^W\//, '')
    const tags = trimmed.match(/(?:W\/)?"[^"]*"/g)
    return tags ? tags.some(tag => tag.replace(/^W\//, '') === target) : false
}

export const GET: RequestHandler = async ({ params, fetch, request, url }) => {
    const apiEndpoint = env.INTERNAL_API_ENDPOINT ?? env.VITE_API_ENDPOINT ?? ''
    const forwarded = forwardedHeaders(request)
    let upload: UploadData

    try {
        upload = await fetchUpload(params.id, apiEndpoint, fetch, forwarded)
    } catch (err) {
        const status = err instanceof ApiError && err.status >= 400 ? err.status : 502
        throw error(status, status === 404 ? 'Upload not found' : errorText(err))
    }

    if (!hasGeneratedCard(upload)) throw error(404, 'Preview not found')

    const etag = `"og-v${OG_CARD_VERSION}-${upload.id}"`
    if (matchesIfNoneMatch(request.headers.get('if-none-match'), etag)) {
        return new Response(null, {
            status: 304,
            headers: {
                'Cache-Control': OG_CACHE_CONTROL,
                ETag: etag
            }
        })
    }

    const leadMediaDataUri = await loadLeadMedia(upload, apiEndpoint, fetch, forwarded)
    const png = await renderOgCard(upload, url.hostname, leadMediaDataUri, await loadFonts())

    return new Response(png, {
        headers: {
            'Cache-Control': OG_CACHE_CONTROL,
            'Content-Length': String(png.byteLength),
            'Content-Type': 'image/png',
            ETag: etag
        }
    })
}
