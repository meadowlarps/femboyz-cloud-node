/**
 * Waveform peaks for the playlist player, fetched from the server's waveform endpoint as
 * WAVEFORM_POINTS loudness bytes (0..255) and scaled to 0..1. Computing them on the server
 * works for files of any size without downloading or decoding the whole track in the browser.
 * Results are kept per track for the page's life.
 */

export const WAVEFORM_POINTS = 1024

const cache = new Map<string, Promise<Float32Array | null>>()

export function loadWaveform(uploadId: string, fileIndex: number): Promise<Float32Array | null> {
    const url = `/${encodeURIComponent(uploadId)}/waveform/${fileIndex}`
    let peaks = cache.get(url)
    if (!peaks) {
        peaks = fetchWaveform(url).catch((err: unknown) => {
            console.warn('Waveform unavailable:', err)
            cache.delete(url)
            return null
        })
        cache.set(url, peaks)
    }
    return peaks
}

async function fetchWaveform(url: string): Promise<Float32Array> {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const bytes = new Uint8Array(await response.arrayBuffer())
    if (bytes.length === 0) throw new Error('Empty waveform')
    const points = new Float32Array(bytes.length)
    for (let i = 0; i < bytes.length; i++) points[i] = bytes[i] / 255
    return points
}
