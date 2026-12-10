import type { RequestHandler } from './$types'
import { error } from '@sveltejs/kit'
import { env } from '$env/dynamic/private'
import { fetchUpload, type FileData, type UploadData } from '$lib/upload/downloader'
import { ApiError, errorText } from '$lib/apiError'
import { forwardedHeaders } from '$lib/upload/forwarded'
import { cachedAudioWaveform, WAVEFORM_VERSION } from '$lib/server/upload/audioWaveform'

function rawFileUrl(upload: UploadData, file: FileData, apiEndpoint: string): string {
    return apiEndpoint
        ? `${apiEndpoint.replace(/\/$/, '')}/${upload.id}/${file.index}`
        : file.url
}

function matchesIfNoneMatch(header: string | null, etag: string): boolean {
    if (!header) return false
    const trimmed = header.trim()
    if (trimmed === '*') return true
    const target = etag.replace(/^W\//, '')
    const tags = trimmed.match(/(?:W\/)?"[^"]*"/g)
    return tags ? tags.some(tag => tag.replace(/^W\//, '') === target) : false
}

export const GET: RequestHandler = async ({ params, fetch, request }) => {
    if (!/^\d+$/.test(params.index)) throw error(404, 'File not found')
    const fileIndex = Number(params.index)
    if (!Number.isSafeInteger(fileIndex)) throw error(404, 'File not found')

    const apiEndpoint = env.INTERNAL_API_ENDPOINT ?? env.VITE_API_ENDPOINT ?? ''
    const forwarded = forwardedHeaders(request)
    let upload: UploadData

    try {
        upload = await fetchUpload(params.id, apiEndpoint, fetch, forwarded)
    } catch (err) {
        const status = err instanceof ApiError && err.status >= 400 ? err.status : 502
        throw error(status, status === 404 ? 'Upload not found' : errorText(err))
    }

    const file = upload.files[fileIndex]
    if (!file || !file.mime.toLowerCase().startsWith('audio/')) {
        throw error(404, 'Audio file not found')
    }

    const etag = `"waveform-v${WAVEFORM_VERSION}-${upload.id}-${file.index}"`
    const cacheControl = `${upload.public ? 'public' : 'private'}, max-age=31536000, immutable, no-transform`

    if (matchesIfNoneMatch(request.headers.get('if-none-match'), etag)) {
        return new Response(null, {
            status: 304,
            headers: {
                'Cache-Control': cacheControl,
                ETag: etag
            }
        })
    }

    const peaks = await cachedAudioWaveform(`${upload.id}:${file.index}`, rawFileUrl(upload, file, apiEndpoint))
    if (!peaks) {
        return new Response(null, {
            status: 422,
            headers: { 'Cache-Control': 'no-store' }
        })
    }

    return new Response(peaks, {
        headers: {
            'Cache-Control': cacheControl,
            'Content-Length': String(peaks.byteLength),
            'Content-Type': 'application/octet-stream',
            ETag: etag
        }
    })
}
