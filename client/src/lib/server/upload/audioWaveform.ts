import { spawn } from 'node:child_process'
import ffmpegPath from 'ffmpeg-static'
import { WAVEFORM_POINTS } from '../../upload/waveform.js'

export const WAVEFORM_VERSION = 1

const DECODE_RATE = 8000
const TIMEOUT_MS = 60_000
const FINE_CAP = WAVEFORM_POINTS * 4
const HALF_CAP = FINE_CAP / 2

const CACHE_MAX_ENTRIES = 512
const MAX_CONCURRENT = 2

/**
 * Streaming RMS bucketer with O(1) memory: accumulates squared samples into up to FINE_CAP fine
 * buckets, halving resolution in place whenever the buffer fills, then projects onto
 * WAVEFORM_POINTS normalized 0..255 loudness bytes.
 */
export class WaveformAccumulator {
    private readonly sumSq = new Float64Array(FINE_CAP)
    private readonly count = new Float64Array(FINE_CAP)
    private bucket = 0
    private inBucket = 0
    private bucketSize = 1
    private leftover: number | null = null

    pushBuffer(chunk: Buffer): void {
        if (chunk.length === 0) return
        let offset = 0
        if (this.leftover !== null) {
            const sample = ((this.leftover | (chunk[0] << 8)) << 16) >> 16
            this.leftover = null
            this.pushSample(sample)
            offset = 1
        }
        for (; offset + 1 < chunk.length; offset += 2) {
            const sample = ((chunk[offset] | (chunk[offset + 1] << 8)) << 16) >> 16
            this.pushSample(sample)
        }
        if (offset < chunk.length) {
            this.leftover = chunk[offset]
        }
    }

    pushSample(sample: number): void {
        this.sumSq[this.bucket] += sample * sample
        this.count[this.bucket] += 1
        this.inBucket += 1
        if (this.inBucket < this.bucketSize) return

        this.bucket += 1
        this.inBucket = 0
        if (this.bucket < FINE_CAP) return

        for (let i = 0; i < HALF_CAP; i++) {
            this.sumSq[i] = this.sumSq[i * 2] + this.sumSq[i * 2 + 1]
            this.count[i] = this.count[i * 2] + this.count[i * 2 + 1]
        }
        this.sumSq.fill(0, HALF_CAP)
        this.count.fill(0, HALF_CAP)
        this.bucket = HALF_CAP
        this.bucketSize *= 2
    }

    finish(): Uint8Array<ArrayBuffer> | null {
        const used = this.inBucket > 0 ? this.bucket + 1 : this.bucket
        if (used === 0) return null

        let totalSamples = 0
        for (let i = 0; i < used; i++) totalSamples += this.count[i]
        if (totalSamples === 0) return null

        const rms = new Float64Array(WAVEFORM_POINTS)
        let loudest = 0
        let fineIdx = 0

        for (let p = 0; p < WAVEFORM_POINTS; p++) {
            const s0 = (p / WAVEFORM_POINTS) * totalSamples
            const s1 = ((p + 1) / WAVEFORM_POINTS) * totalSamples
            let outSumSq = 0
            let outCount = 0

            while (fineIdx < used) {
                const b0 = fineIdx * this.bucketSize
                const bCount = this.count[fineIdx]
                const b1 = b0 + bCount
                if (b1 <= s0) {
                    fineIdx += 1
                    continue
                }
                if (b0 >= s1) break

                const overlap = Math.min(s1, b1) - Math.max(s0, b0)
                if (overlap > 0 && bCount > 0) {
                    outSumSq += this.sumSq[fineIdx] * (overlap / bCount)
                    outCount += overlap
                }
                if (b1 <= s1) fineIdx += 1
                else break
            }

            const value = outCount > 0 ? Math.sqrt(outSumSq / outCount) : 0
            rms[p] = value
            if (value > loudest) loudest = value
        }

        const out = new Uint8Array(new ArrayBuffer(WAVEFORM_POINTS))
        if (loudest > 0) {
            for (let p = 0; p < WAVEFORM_POINTS; p++) {
                out[p] = Math.round((rms[p] / loudest) * 255)
            }
        }
        return out
    }
}

export async function extractAudioWaveform(source: string): Promise<Uint8Array<ArrayBuffer> | null> {
    const binary = ffmpegPath
    if (!binary) return null

    return new Promise(resolve => {
        const child = spawn(binary, [
            '-hide_banner',
            '-loglevel', 'error',
            '-nostdin',
            '-i', source,
            '-map', '0:a:0',
            '-vn',
            '-sn',
            '-dn',
            '-ac', '1',
            '-ar', String(DECODE_RATE),
            '-f', 's16le',
            'pipe:1'
        ], { windowsHide: true })
        child.stderr.resume()

        const acc = new WaveformAccumulator()
        let settled = false
        let timer: ReturnType<typeof setTimeout> | undefined

        const finish = (peaks: Uint8Array<ArrayBuffer> | null) => {
            if (settled) return
            settled = true
            if (timer) clearTimeout(timer)
            resolve(peaks)
        }

        timer = setTimeout(() => {
            child.kill('SIGKILL')
            finish(null)
        }, TIMEOUT_MS)

        child.stdout.on('data', (chunk: Buffer) => {
            acc.pushBuffer(chunk)
        })
        child.on('error', () => finish(null))
        child.on('close', code => {
            finish(code === 0 ? acc.finish() : null)
        })
    })
}

const cache = new Map<string, Uint8Array<ArrayBuffer>>()
const inFlight = new Map<string, Promise<Uint8Array<ArrayBuffer> | null>>()
let active = 0
const waitQueue: (() => void)[] = []

function acquireSlot(): Promise<void> {
    if (active < MAX_CONCURRENT) {
        active += 1
        return Promise.resolve()
    }
    return new Promise(resolve => {
        waitQueue.push(() => {
            active += 1
            resolve()
        })
    })
}

function releaseSlot(): void {
    active -= 1
    const next = waitQueue.shift()
    if (next) next()
}

function cacheSet(key: string, value: Uint8Array<ArrayBuffer>): void {
    cache.delete(key)
    cache.set(key, value)
    if (cache.size > CACHE_MAX_ENTRIES) {
        const oldest = cache.keys().next().value
        if (oldest !== undefined) cache.delete(oldest)
    }
}

export async function cachedAudioWaveform(
    cacheKey: string,
    source: string
): Promise<Uint8Array<ArrayBuffer> | null> {
    const cached = cache.get(cacheKey)
    if (cached) {
        cache.delete(cacheKey)
        cache.set(cacheKey, cached)
        return cached
    }

    let pending = inFlight.get(cacheKey)
    if (!pending) {
        pending = (async () => {
            await acquireSlot()
            try {
                const peaks = await extractAudioWaveform(source)
                if (peaks) cacheSet(cacheKey, peaks)
                return peaks
            } finally {
                releaseSlot()
                inFlight.delete(cacheKey)
            }
        })()
        inFlight.set(cacheKey, pending)
    }
    return pending
}
