import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import ffmpegPath from '../client/node_modules/ffmpeg-static/index.js'
import { WAVEFORM_POINTS } from '../client/src/lib/upload/waveform.ts'
import { extractAudioWaveform, WaveformAccumulator } from '../client/src/lib/server/upload/audioWaveform.ts'

test('WaveformAccumulator handles empty, short, silent, odd-chunked, and multi-halving streams', () => {
    assert.equal(new WaveformAccumulator().finish(), null)

    const silent = new WaveformAccumulator()
    for (let i = 0; i < 200; i++) silent.pushSample(0)
    const silentPeaks = silent.finish()
    assert.ok(silentPeaks)
    assert.equal(silentPeaks.length, WAVEFORM_POINTS)
    assert.ok(silentPeaks.every(v => v === 0))

    // Short clip (< WAVEFORM_POINTS): first half quiet, second half loud
    const shortAcc = new WaveformAccumulator()
    for (let i = 0; i < 100; i++) shortAcc.pushSample(i < 50 ? 500 : 2000)
    const shortPeaks = shortAcc.finish()
    assert.ok(shortPeaks)
    assert.equal(shortPeaks.length, WAVEFORM_POINTS)
    assert.ok(shortPeaks[100] > 50 && shortPeaks[100] < 80)
    assert.equal(shortPeaks[900], 255)

    // Long clip crossing multiple halving boundaries (> 4096 * 4 samples)
    const total = 20_000
    const raw = Buffer.alloc(total * 2)
    for (let i = 0; i < total; i++) {
        const amp = i < 5_000 ? 0 : i < 12_500 ? 10_000 : 20_000
        raw.writeInt16LE(i % 2 === 0 ? amp : -amp, i * 2)
    }

    const whole = new WaveformAccumulator()
    whole.pushBuffer(raw)
    const wholePeaks = whole.finish()
    assert.ok(wholePeaks)
    assert.equal(wholePeaks.length, WAVEFORM_POINTS)
    assert.equal(wholePeaks[100], 0)
    assert.ok(wholePeaks[450] >= 120 && wholePeaks[450] <= 135)
    assert.equal(wholePeaks[850], 255)

    // Odd-sized chunks must decode identically to a single contiguous buffer
    const chunked = new WaveformAccumulator()
    for (let pos = 0; pos < raw.length; pos += 3) {
        chunked.pushBuffer(raw.subarray(pos, Math.min(raw.length, pos + 3)))
    }
    assert.deepEqual(chunked.finish(), wholePeaks)
})

test('extractAudioWaveform decodes MP3 from disk and HTTP and rejects missing input', async () => {
    assert.ok(ffmpegPath, 'ffmpeg-static binary must exist')
    const dir = await mkdtemp(join(tmpdir(), 'femboyz-waveform-'))
    let server: http.Server | undefined
    try {
        const mp3 = join(dir, 'contour.mp3')
        // 1s silence + 1s full-scale tone + 1s quarter-scale tone
        const gen = spawnSync(ffmpegPath, [
            '-y',
            '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono:d=1',
            '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100:duration=1',
            '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100:duration=1',
            '-filter_complex', '[2:a]volume=0.25[quiet];[0:a][1:a][quiet]concat=n=3:v=0:a=1[out]',
            '-map', '[out]',
            '-c:a', 'libmp3lame',
            '-b:a', '96k',
            mp3
        ])
        assert.equal(gen.status, 0, gen.stderr.toString())

        const diskPeaks = await extractAudioWaveform(mp3)
        assert.ok(diskPeaks)
        assert.equal(diskPeaks.length, WAVEFORM_POINTS)
        assert.ok(diskPeaks[150] <= 5, `expected silent start, got ${diskPeaks[150]}`)
        assert.equal(Math.max(...diskPeaks.subarray(380, 640)), 255, 'expected loud middle peak to normalize to 255')
        assert.ok(diskPeaks[512] >= 200, `expected loud middle, got ${diskPeaks[512]}`)
        assert.ok(diskPeaks[850] >= 45 && diskPeaks[850] <= 85, `expected quiet end, got ${diskPeaks[850]}`)

        // Also test over HTTP (matches INTERNAL_API_ENDPOINT in production)
        const bytes = await readFile(mp3)
        server = http.createServer((_req, res) => {
            res.writeHead(200, {
                'Content-Type': 'audio/mpeg',
                'Content-Length': String(bytes.byteLength),
                'Accept-Ranges': 'bytes'
            })
            res.end(bytes)
        })
        await new Promise<void>(resolve => server!.listen(0, '127.0.0.1', resolve))
        const address = server.address()
        assert.ok(address && typeof address === 'object')
        const httpPeaks = await extractAudioWaveform(`http://127.0.0.1:${address.port}/0`)
        assert.deepEqual(httpPeaks, diskPeaks)

        assert.equal(await extractAudioWaveform(join(dir, 'missing.mp3')), null)
    } finally {
        await new Promise<void>(resolve => server ? server.close(() => resolve()) : resolve())
        await rm(dir, { recursive: true, force: true })
    }
})
