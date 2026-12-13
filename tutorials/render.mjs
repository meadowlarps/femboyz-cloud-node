// Renders every composition to client/static/tutorials/<id>.mp4 plus a <id>.jpg poster.
// node render.mjs [id …]
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { bundle } from '@remotion/bundler'
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer'

const here = path.dirname(fileURLToPath(import.meta.url))
const out = path.join(here, '../client/static/tutorials')
const only = process.argv.slice(2)

// a frame from each video's final step, so the poster already shows the result
const POSTER_FRAME = { sharex: 430, linux: 455, macos: 525, iphone: 720 }

const serveUrl = await bundle({ entryPoint: path.join(here, 'src/index.ts'), publicDir: path.join(here, 'public') })

for (const id of Object.keys(POSTER_FRAME)) {
    if (only.length && !only.includes(id)) continue
    const composition = await selectComposition({ serveUrl, id })
    await renderMedia({
        serveUrl,
        composition,
        codec: 'h264',
        crf: 30,
        x264Preset: 'veryslow',
        pixelFormat: 'yuv420p',
        muted: true,
        outputLocation: path.join(out, `${id}.mp4`)
    })
    await renderStill({
        serveUrl,
        composition,
        frame: POSTER_FRAME[id],
        imageFormat: 'jpeg',
        jpegQuality: 78,
        output: path.join(out, `${id}.jpg`)
    })
    console.log(`rendered ${id}`)
}
