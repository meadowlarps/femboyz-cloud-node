/**
 * Waveform peaks for the playlist player, computed in the browser: the file is fetched once,
 * decoded at a low sample rate (enough for loudness, and a long track stays small in memory) and
 * reduced to WAVEFORM_POINTS loudness values in 0..1. Results are kept per URL for the page's life.
 */

export const WAVEFORM_POINTS = 1024
/** bigger files get no waveform: they'd cost a long download and a lot of memory to decode */
export const WAVEFORM_MAX_BYTES = 25 * 1024 * 1024
const DECODE_RATE = 8000

const cache = new Map<string, Promise<Float32Array | null>>()

export function loadWaveform(url: string, size: number): Promise<Float32Array | null> {
    if (size > WAVEFORM_MAX_BYTES || typeof OfflineAudioContext === 'undefined') return Promise.resolve(null)
    let peaks = cache.get(url)
    if (!peaks) {
        peaks = computeWaveform(url).catch((err: unknown) => {
            console.warn('Waveform unavailable:', err)
            return null
        })
        cache.set(url, peaks)
    }
    return peaks
}

async function computeWaveform(url: string): Promise<Float32Array> {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const bytes = await response.arrayBuffer()
    // decodeAudioData resamples to the context's rate
    const decoded = await new OfflineAudioContext(1, 1, DECODE_RATE).decodeAudioData(bytes)

    const channels = Array.from({ length: decoded.numberOfChannels }, (_, c) => decoded.getChannelData(c))
    const length = decoded.length
    const points = new Float32Array(WAVEFORM_POINTS)
    let loudest = 0
    for (let p = 0; p < WAVEFORM_POINTS; p++) {
        const from = Math.floor((p / WAVEFORM_POINTS) * length)
        const to = Math.max(from + 1, Math.floor(((p + 1) / WAVEFORM_POINTS) * length))
        let sum = 0
        for (const data of channels) {
            for (let i = from; i < to && i < length; i++) sum += data[i] * data[i]
        }
        const rms = Math.sqrt(sum / ((to - from) * channels.length))
        points[p] = rms
        if (rms > loudest) loudest = rms
    }
    if (loudest > 0) for (let p = 0; p < WAVEFORM_POINTS; p++) points[p] /= loudest
    return points
}
