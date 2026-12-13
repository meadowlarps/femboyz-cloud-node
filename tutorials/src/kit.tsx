// Shared pieces for the screenshot-uploader micro tutorials. 960×600, 30 fps.
// The app UIs (in sharex/linux/macos/iphone.tsx) are drawn to look like the real apps, from
// captures of GNOME Settings 50 and Flameshot, ShareX 22.5's own theme/XAML, and Apple's guides.
// The step bar, key overlays and the "Link copied" card are ours, in the site's colors.
import React from 'react'
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { loadFont } from '@remotion/google-fonts/Inter'
import { loadFont as loadMono } from '@remotion/google-fonts/JetBrainsMono'
import { loadFont as loadCascadia } from '@remotion/google-fonts/CascadiaMono'

export const { fontFamily } = loadFont('normal', { weights: ['400', '500', '600', '700', '800'], subsets: ['latin'] })
export const { fontFamily: monoFamily } = loadMono('normal', { weights: ['400', '500'], subsets: ['latin'] })
export const { fontFamily: cascadiaFamily } = loadCascadia('normal', { weights: ['400'], subsets: ['latin'] })

/** The site's palette: step bar, key overlays, the site itself. */
export const C = {
    bg: '#1b1a1a',
    deep: '#121111',
    panel: '#211f1f',
    line: '#3a3437',
    lineStrong: '#5b5357',
    text: '#f4f4f4',
    muted: '#9e9699',
    dim: '#8a8285',
    accent: '#c30f45',
    green: '#7dd3a7'
}

export const W = 960
export const H = 600
export const BAR = 80 // step bar height at the bottom
export const STAGE_H = H - BAR

/** Every world below is one 1280×720 screen; the camera zooms into it. */
export const SCREEN = { w: 1280, h: 720 }

const ease = Easing.bezier(0.45, 0, 0.2, 1)

/** 0→1 between two frames, eased and clamped. */
export function tween(frame: number, from: number, to: number, easing = ease) {
    return interpolate(frame, [from, to], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing })
}

/** Springy 0→1 entrance from `at`. */
export function usePop(at: number, damping = 14) {
    const frame = useCurrentFrame()
    const { fps } = useVideoConfig()
    return spring({ frame: frame - at, fps, config: { damping, stiffness: 170, mass: 0.7 } })
}

/** 1 for a few frames around `at`, for a pressed look. */
export function pressed(frame: number, at: number | undefined, span = 4) {
    if (at === undefined) return 0
    return Math.max(0, 1 - Math.abs(frame - at) / span)
}

export const Frame: React.FC<{ children: React.ReactNode; total: number }> = ({ children, total }) => {
    const frame = useCurrentFrame()
    // fade in from and out to the same dark frame, so the loop seam is invisible
    const fade = Math.min(tween(frame, 0, 8), 1 - tween(frame, total - 10, total))
    return (
        <AbsoluteFill style={{ background: C.deep, fontFamily, color: C.text }}>
            <style>{'*, *::before, *::after { box-sizing: border-box; }'}</style>
            <AbsoluteFill style={{ opacity: fade }}>{children}</AbsoluteFill>
        </AbsoluteFill>
    )
}

/** The working area above the step bar. */
export const Stage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: STAGE_H, overflow: 'hidden', background: '#000' }}>{children}</div>
)

export type Step = { label: string; from: number; to: number }
export type Cue = { text: string; from: number; to: number }

/** Progress segments on top, then the step number and the current instruction. */
export const CueBar: React.FC<{ steps: Step[]; cues: Cue[] }> = ({ steps, cues }) => {
    const frame = useCurrentFrame()
    const stepIndex = Math.max(0, steps.findIndex((st) => frame >= st.from && frame < st.to))
    const cue = cues.find((c) => frame >= c.from && frame < c.to)
    const show = cue ? tween(frame, cue.from, cue.from + 6) * (1 - tween(frame, cue.to - 4, cue.to)) : 0
    return (
        <div style={{ position: 'absolute', left: 0, bottom: 0, width: W, height: BAR, background: C.deep, borderTop: `1px solid ${C.line}` }}>
            <div style={{ position: 'absolute', left: 0, right: 0, top: -1, height: 4, display: 'grid', gridTemplateColumns: `repeat(${steps.length}, 1fr)`, gap: 4 }}>
                {steps.map((st) => {
                    const p = tween(frame, st.from, st.to, Easing.linear)
                    return (
                        <span key={st.label} style={{ position: 'relative', background: C.line }}>
                            <span style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${p * 100}%`, background: frame < st.to ? C.accent : C.lineStrong }} />
                        </span>
                    )
                })}
            </div>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', gap: 16, padding: '0 28px' }}>
                <span style={{ flex: 'none', display: 'grid', placeItems: 'center', width: 40, height: 40, fontSize: 22, fontWeight: 600, color: '#fff', background: C.accent }}>
                    {stepIndex + 1}
                </span>
                <span style={{ fontSize: 30, lineHeight: '36px', fontWeight: 600, whiteSpace: 'nowrap', opacity: show, transform: `translateY(${(1 - show) * 6}px)` }}>
                    {cue?.text}
                </span>
                <span style={{ marginLeft: 'auto', fontSize: 22, color: C.dim }}>
                    {stepIndex + 1}/{steps.length}
                </span>
            </div>
        </div>
    )
}

export type Waypoint = { f: number; x: number; y: number }
export type Shot = { f: number; x: number; y: number; z: number }

/** Value of a keyframed path at `frame`, easing between points. */
function along<T extends { f: number }>(frame: number, points: T[], keys: (keyof T)[]): T {
    const out = { ...points[0]! }
    for (let i = 1; i < points.length; i++) {
        const a = points[i - 1]!
        const b = points[i]!
        if (frame >= a.f) {
            const t = tween(frame, a.f, b.f)
            for (const k of keys) (out[k] as number) = (a[k] as number) + ((b[k] as number) - (a[k] as number)) * t
        }
    }
    return out
}

/** Zooms and pans so (x, y) of the world sits in the middle of the stage at zoom z. */
export const Camera: React.FC<{ shots: Shot[]; children: React.ReactNode }> = ({ shots, children }) => {
    const frame = useCurrentFrame()
    const { x, y, z } = along(frame, shots, ['x', 'y', 'z'])
    return (
        <div
            style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: SCREEN.w,
                height: SCREEN.h,
                transformOrigin: '0 0',
                transform: `translate(${W / 2}px, ${STAGE_H / 2}px) scale(${z}) translate(${-x}px, ${-y}px)`
            }}
        >
            {children}
        </div>
    )
}

/** Where the cursor is at `frame` along `path`. */
export function cursorAt(frame: number, path: Waypoint[]) {
    return along(frame, path, ['x', 'y'])
}

/**
 * Mouse pointer gliding through waypoints; `clicks` are frames where it presses.
 * `look`: win = white arrow with a black edge (Windows), dark = black arrow with a white edge (macOS, GNOME).
 */
export const Cursor: React.FC<{ path: Waypoint[]; clicks?: number[]; hideAfter?: number; showFrom?: number; look?: 'win' | 'dark'; size?: number }> = ({
    path,
    clicks = [],
    hideAfter,
    showFrom,
    look = 'dark',
    size = 26
}) => {
    const frame = useCurrentFrame()
    if (hideAfter !== undefined && frame > hideAfter) return null
    if (showFrom !== undefined && frame < showFrom) return null
    const { x, y } = cursorAt(frame, path)
    let press = 0
    let ring = -1
    for (const c of clicks) {
        press = Math.max(press, pressed(frame, c, 4))
        if (frame >= c && frame < c + 14) ring = (frame - c) / 14
    }
    const fill = look === 'win' ? '#fff' : '#000'
    const edge = look === 'win' ? '#000' : '#fff'
    return (
        <>
            {ring >= 0 && (
                <div
                    style={{
                        position: 'absolute',
                        left: x - 20 * ring - 5,
                        top: y - 20 * ring - 5,
                        width: 10 + 40 * ring,
                        height: 10 + 40 * ring,
                        borderRadius: '50%',
                        border: '2px solid #fff',
                        boxShadow: '0 0 0 1px #0006',
                        opacity: 1 - ring
                    }}
                />
            )}
            <svg
                width={size}
                height={size}
                viewBox="0 0 24 24"
                style={{ position: 'absolute', left: x - (4 * size) / 24, top: y - (2 * size) / 24, transform: `scale(${1 - press * 0.16})`, transformOrigin: '15% 8%', filter: 'drop-shadow(0 2px 3px #0008)' }}
            >
                <path d="M4 2 L4 19 L8.6 14.8 L11.6 21.4 L14.4 20.2 L11.5 13.8 L17.8 13.6 Z" fill={fill} stroke={edge} strokeWidth={1.3} strokeLinejoin="round" />
            </svg>
        </>
    )
}

/** The crosshair pointer capture tools show while picking an area; `coords` adds macOS's position readout. */
export const CrossCursor: React.FC<{ path: Waypoint[]; coords?: boolean }> = ({ path, coords }) => {
    const frame = useCurrentFrame()
    const { x, y } = cursorAt(frame, path)
    const line = (style: React.CSSProperties) => <span style={{ position: 'absolute', background: '#fff', boxShadow: '0 0 0 1px #000', ...style }} />
    return (
        <>
            {line({ left: x - 14, top: y - 1, width: 28, height: 2 })}
            {line({ left: x - 1, top: y - 14, width: 2, height: 28 })}
            {coords && (
                <span style={{ position: 'absolute', left: x + 10, top: y + 8, fontFamily, fontSize: 12, lineHeight: '14px', fontWeight: 600, color: '#fff', textShadow: '0 0 2px #000, 0 0 2px #000' }}>
                    {Math.round(x)}
                    <br />
                    {Math.round(y)}
                </span>
            )}
        </>
    )
}

/** Keycaps floating over the stage while keys are pressed: `keys` go down together at `pressAt`. */
export const KeyCombo: React.FC<{ keys: string[]; at: number; pressAt: number; out: number; x?: number; y?: number }> = ({ keys, at, pressAt, out, x = W / 2, y = 420 }) => {
    const frame = useCurrentFrame()
    const pop = usePop(at, 15)
    if (frame < at || frame > out + 8) return null
    const leave = tween(frame, out, out + 8)
    const down = frame >= pressAt && frame < out ? 1 : pressed(frame, pressAt, 3)
    return (
        <div
            style={{
                position: 'absolute',
                left: x,
                top: y,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: 14,
                background: '#0b0b0dcc',
                border: `1px solid ${C.line}`,
                borderRadius: 18,
                transform: `translate(-50%, -50%) scale(${(0.85 + 0.15 * pop) * (1 - 0.1 * leave)})`,
                opacity: Math.min(pop, 1 - leave)
            }}
        >
            {keys.map((k, i) => (
                <React.Fragment key={k}>
                    {i > 0 && <span style={{ fontSize: 26, color: C.dim, fontWeight: 600 }}>+</span>}
                    <span
                        style={{
                            minWidth: 70,
                            height: 64,
                            padding: '0 18px',
                            display: 'grid',
                            placeItems: 'center',
                            fontSize: k.length > 2 ? 24 : 30,
                            fontWeight: 600,
                            color: '#fff',
                            background: down ? '#3d2a31' : 'linear-gradient(#45454b, #303035)',
                            border: `1.5px solid ${down ? C.accent : '#5c5c63'}`,
                            borderRadius: 10,
                            boxShadow: down ? `0 1px 0 #111, 0 0 18px ${C.accent}80` : '0 6px 0 #151517',
                            transform: `translateY(${down ? 5 : 0}px)`
                        }}
                    >
                        {k}
                    </span>
                </React.Fragment>
            ))}
        </div>
    )
}

/** Text that types out from `at`. */
export const Typed: React.FC<{ text: string; at: number; cps?: number; caret?: boolean; caretColor?: string }> = ({ text, at, cps = 22, caret = true, caretColor = 'currentColor' }) => {
    const frame = useCurrentFrame()
    const { fps } = useVideoConfig()
    const count = Math.max(0, Math.floor(((frame - at) / fps) * cps))
    const shown = text.slice(0, count)
    const typing = count > 0 && count < text.length
    return (
        <>
            {shown}
            {caret && (typing || (frame >= at && frame % 30 < 16)) && <Caret color={caretColor} />}
        </>
    )
}

export const Caret: React.FC<{ color?: string }> = ({ color = 'currentColor' }) => (
    <span style={{ display: 'inline-block', width: 2, height: '1.15em', marginLeft: 1, verticalAlign: 'text-bottom', background: color }} />
)

/** A one-path line icon in a 24 grid. */
export const Sym: React.FC<{ d: string; size?: number; color?: string; w?: number }> = ({ d, size = 16, color = 'currentColor', w = 1.8 }) => (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}>
        <path d={d} />
    </svg>
)

/** Pasted text: appears in one go at `at` with a brief highlight. */
export const Pasted: React.FC<{ text: string; at: number; glow?: string }> = ({ text, at, glow = '195, 15, 69' }) => {
    const frame = useCurrentFrame()
    if (frame < at) return null
    const g = 1 - tween(frame, at, at + 18)
    return <span style={{ background: `rgba(${glow}, ${0.5 * g})`, borderRadius: 3 }}>{text}</span>
}

/** Our "Link copied" card, sliding in at the top right of the stage. */
export const Toast: React.FC<{ at: number; url?: string }> = ({ at, url = 'femboyz.cloud/7111HNKA' }) => {
    const frame = useCurrentFrame()
    const pop = usePop(at, 16)
    if (frame < at) return null
    return (
        <div
            style={{
                position: 'absolute',
                right: 24,
                top: 24,
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                padding: '16px 22px',
                fontFamily,
                background: C.deep,
                border: `1px solid ${C.green}`,
                boxShadow: '0 20px 50px #000c',
                transform: `translateX(${(1 - pop) * 60}px)`,
                opacity: pop
            }}
        >
            <svg viewBox="0 0 24 24" width={40} height={40} fill="none" stroke={C.green} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12 4 4L19 6" />
            </svg>
            <div>
                <div style={{ fontSize: 30, fontWeight: 700, color: C.green }}>Link copied</div>
                <div style={{ fontSize: 24, color: C.muted, fontFamily: monoFamily, marginTop: 4 }}>{url}</div>
            </div>
        </div>
    )
}

/** Something on screen worth screenshotting: a photo of a cat in a plain viewer window. */
export const CatPhoto: React.FC<{ x: number; y: number; w: number; h: number; radius?: number; titleBar?: number; dark?: string }> = ({ x, y, w, h, radius = 10, titleBar = 34, dark = '#202022' }) => (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: radius, overflow: 'hidden', background: dark, boxShadow: '0 18px 50px #0009', border: '1px solid #ffffff14' }}>
        <div style={{ height: titleBar, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 600, color: '#ddd', borderBottom: '1px solid #ffffff10' }}>
            cat.jpg
        </div>
        <CatArt w={w} h={h - titleBar} />
    </div>
)

export const CatArt: React.FC<{ w: number; h: number }> = ({ w, h }) => (
    <div style={{ position: 'relative', width: w, height: h, overflow: 'hidden', background: 'linear-gradient(160deg, #f2a65a 0%, #e0607e 45%, #5b3a8c 100%)' }}>
        <div style={{ position: 'absolute', left: -w * 0.1, right: -w * 0.1, bottom: -h * 0.2, height: h * 0.55, borderRadius: '50%', background: '#2a1d3d' }} />
        <svg viewBox="0 0 100 100" width={h * 0.62} height={h * 0.62} style={{ position: 'absolute', left: w / 2 - h * 0.31, top: h * 0.24 }}>
            <path d="M20 95 L20 34 L33 48 Q50 40 67 48 L80 34 L80 95 Z" fill="#141018" />
            <circle cx="39" cy="64" r="6.5" fill="#ffe9a8" />
            <circle cx="61" cy="64" r="6.5" fill="#ffe9a8" />
            <circle cx="39" cy="64" r="2.6" fill="#141018" />
            <circle cx="61" cy="64" r="2.6" fill="#141018" />
            <path d="M47 74 L53 74 L50 77 Z" fill="#f49ac1" />
        </svg>
        <div style={{ position: 'absolute', right: w * 0.12, top: h * 0.12, width: h * 0.16, height: h * 0.16, borderRadius: '50%', background: '#fff3c4', boxShadow: '0 0 40px #fff3c4aa' }} />
    </div>
)

/** A screen-wide white flash when a screenshot is taken. */
export const Flash: React.FC<{ at: number }> = ({ at }) => {
    const frame = useCurrentFrame()
    if (frame < at || frame > at + 10) return null
    return <AbsoluteFill style={{ background: '#fff', opacity: 0.55 * (1 - tween(frame, at, at + 10)) }} />
}

/** Rectangle being dragged from (x1, y1) towards (x2, y2) between frames `from` and `to`. */
export function dragRect(frame: number, r: { x1: number; y1: number; x2: number; y2: number; from: number; to: number }) {
    const t = tween(frame, r.from, r.to)
    return { x: r.x1, y: r.y1, w: (r.x2 - r.x1) * t, h: (r.y2 - r.y1) * t }
}

/** A dim layer with a clear hole at the rectangle. */
export const DimHole: React.FC<{ x: number; y: number; w: number; h: number; dim: number }> = ({ x, y, w, h, dim }) => (
    <div style={{ position: 'absolute', left: x, top: y, width: Math.max(w, 0.01), height: Math.max(h, 0.01), boxShadow: `0 0 0 4000px rgba(0,0,0,${dim})` }} />
)
