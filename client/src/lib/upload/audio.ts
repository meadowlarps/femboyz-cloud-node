/** `mm:ss`, or `h:mm:ss` past an hour; `--:--` while the length is unknown */
export function formatTime(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return '--:--'
    const total = Math.floor(seconds)
    const h = Math.floor(total / 3600)
    const m = Math.floor((total % 3600) / 60)
    const s = total % 60
    const mm = String(m).padStart(2, '0')
    const ss = String(s).padStart(2, '0')
    return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

/** `track.mp3` → `{ name: 'track', ext: 'mp3' }`; no extension falls back to the MIME subtype */
export function splitTrackName(filename: string, mime: string): { name: string, ext: string } {
    const dot = filename.lastIndexOf('.')
    if (dot > 0 && filename.length - dot <= 6) {
        return { name: filename.slice(0, dot), ext: filename.slice(dot + 1).toLowerCase() }
    }
    const sub = mime.split('/')[1]?.replace(/^x-/, '') ?? ''
    return { name: filename, ext: sub.length <= 6 ? sub : '' }
}
