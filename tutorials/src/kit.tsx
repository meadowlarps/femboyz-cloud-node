// Shared pieces for the screenshot-uploader micro tutorials. 960×600, 30 fps.
// Generic, site-styled stand-ins for desktop UI: nothing here copies a real app's look.
import React from 'react'
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { loadFont } from '@remotion/google-fonts/Inter'
import { loadFont as loadMono } from '@remotion/google-fonts/JetBrainsMono'

export const { fontFamily } = loadFont('normal', { weights: ['400', '500', '600', '700'], subsets: ['latin'] })
export const { fontFamily: monoFamily } = loadMono('normal', { weights: ['400', '500'], subsets: ['latin'] })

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

/** The working area above the step bar, with a faint dot grid. */
export const Stage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div
        style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: W,
            height: STAGE_H,
            overflow: 'hidden',
            background: C.bg,
            backgroundImage: `radial-gradient(${C.line} 1px, transparent 1px)`,
            backgroundSize: '24px 24px'
        }}
    >
        {children}
    </div>
)

export type Step = { label: string; from: number; to: number }
export type Cue = { text: string; from: number; to: number }

/** Instead of step labels: progress segments on top, then the step number and the current instruction. */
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
                <span
                    style={{
                        fontSize: 30,
                        lineHeight: '36px',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        opacity: show,
                        transform: `translateY(${(1 - show) * 6}px)`
                    }}
                >
                    {cue?.text}
                </span>
                <span style={{ marginLeft: 'auto', fontSize: 22, color: C.dim }}>
                    {stepIndex + 1}/{steps.length}
                </span>
            </div>
        </div>
    )
}

/** Numbered steps along the bottom; the current one lights up with a filling hairline. */
export const StepBar: React.FC<{ steps: Step[] }> = ({ steps }) => {
    const frame = useCurrentFrame()
    return (
        <div
            style={{
                position: 'absolute',
                left: 0,
                bottom: 0,
                width: W,
                height: BAR,
                display: 'grid',
                gridTemplateColumns: `repeat(${steps.length}, 1fr)`,
                borderTop: `1px solid ${C.line}`,
                background: C.deep
            }}
        >
            {steps.map((step, index) => {
                const active = frame >= step.from && frame < step.to
                const done = frame >= step.to
                const progress = tween(frame, step.from, step.to, Easing.linear)
                return (
                    <div
                        key={step.label}
                        style={{
                            position: 'relative',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 14,
                            fontSize: 30,
                            fontWeight: 600,
                            color: active ? C.text : done ? C.muted : C.dim,
                            borderLeft: index ? `1px solid ${C.line}` : 'none'
                        }}
                    >
                        <span
                            style={{
                                display: 'grid',
                                placeItems: 'center',
                                width: 40,
                                height: 40,
                                fontSize: 22,
                                color: active ? '#fff' : 'inherit',
                                background: active ? C.accent : 'transparent',
                                border: `1px solid ${active ? C.accent : C.lineStrong}`
                            }}
                        >
                            {index + 1}
                        </span>
                        {step.label}
                        <span
                            style={{
                                position: 'absolute',
                                left: 0,
                                top: -1,
                                height: 4,
                                width: `${(active || done ? progress : 0) * 100}%`,
                                background: active ? C.accent : C.lineStrong
                            }}
                        />
                    </div>
                )
            })}
        </div>
    )
}

export type Waypoint = { f: number; x: number; y: number }
export type Shot = { f: number; x: number; y: number; z: number }

/** Zooms and pans so (x, y) sits in the middle of the stage at zoom z, easing between shots. */
export const Camera: React.FC<{ shots: Shot[]; children: React.ReactNode }> = ({ shots, children }) => {
    const frame = useCurrentFrame()
    const first = shots[0]!
    let { x, y, z } = first
    for (let i = 1; i < shots.length; i++) {
        const a = shots[i - 1]!
        const b = shots[i]!
        if (frame >= a.f) {
            const t = tween(frame, a.f, b.f)
            x = a.x + (b.x - a.x) * t
            y = a.y + (b.y - a.y) * t
            z = a.z + (b.z - a.z) * t
        }
    }
    return (
        <div
            style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: W,
                height: STAGE_H,
                transformOrigin: '0 0',
                transform: `translate(${W / 2}px, ${STAGE_H / 2}px) scale(${z}) translate(${-x}px, ${-y}px)`
            }}
        >
            {children}
        </div>
    )
}

/** Arrow cursor gliding through waypoints; `clicks` are frames where it presses. */
export const Cursor: React.FC<{ path: Waypoint[]; clicks?: number[]; hideAfter?: number }> = ({ path, clicks = [], hideAfter }) => {
    const frame = useCurrentFrame()
    if (hideAfter !== undefined && frame > hideAfter) return null
    const first = path[0]!
    let x = first.x
    let y = first.y
    for (let i = 1; i < path.length; i++) {
        const a = path[i - 1]!
        const b = path[i]!
        if (frame >= a.f) {
            const t = tween(frame, a.f, b.f)
            x = a.x + (b.x - a.x) * t
            y = a.y + (b.y - a.y) * t
        }
    }
    let press = 0
    let ring = -1
    for (const c of clicks) {
        if (frame >= c - 3 && frame <= c + 4) press = Math.max(press, 1 - Math.abs(frame - c) / 4)
        if (frame >= c && frame < c + 14) ring = (frame - c) / 14
    }
    return (
        <>
            {ring >= 0 && (
                <div
                    style={{
                        position: 'absolute',
                        left: x - 26 * ring - 6,
                        top: y - 26 * ring - 6,
                        width: 12 + 52 * ring,
                        height: 12 + 52 * ring,
                        borderRadius: '50%',
                        border: `2px solid ${C.text}`,
                        opacity: 1 - ring
                    }}
                />
            )}
            <svg
                width={30}
                height={30}
                viewBox="0 0 24 24"
                style={{ position: 'absolute', left: x - 4, top: y - 2, transform: `scale(${1 - press * 0.18})`, transformOrigin: '4px 2px', filter: 'drop-shadow(0 3px 6px #000a)' }}
            >
                <path d="M4 2 L4 19 L8.6 14.8 L11.6 21.4 L14.4 20.2 L11.5 13.8 L17.8 13.6 Z" fill="#fff" stroke="#000" strokeWidth={1.2} strokeLinejoin="round" />
            </svg>
        </>
    )
}

/** Flat window: hairline border, a title strip, no app-specific chrome. */
export const Win: React.FC<{
    x: number
    y: number
    w: number
    h: number
    title: string
    at?: number
    children?: React.ReactNode
}> = ({ x, y, w, h, title, at = 0, children }) => {
    const pop = usePop(at)
    const frame = useCurrentFrame()
    if (frame < at) return null
    return (
        <div
            style={{
                position: 'absolute',
                left: x,
                top: y,
                width: w,
                height: h,
                background: C.panel,
                border: `1px solid ${C.lineStrong}`,
                boxShadow: '0 24px 60px #000b',
                opacity: pop,
                transform: `translateY(${(1 - pop) * 18}px) scale(${0.96 + pop * 0.04})`,
                overflow: 'hidden'
            }}
        >
            <div
                style={{
                    height: 38,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '0 14px',
                    borderBottom: `1px solid ${C.line}`,
                    fontSize: 15,
                    fontWeight: 600,
                    color: C.muted
                }}
            >
                {[0, 1, 2].map((i) => (
                    <span key={i} style={{ width: 10, height: 10, borderRadius: '50%', background: C.lineStrong }} />
                ))}
                <span style={{ marginLeft: 8 }}>{title}</span>
            </div>
            <div style={{ position: 'relative', height: h - 40 }}>{children}</div>
        </div>
    )
}

/** A button that can light up when clicked at `pressAt`. */
export const Btn: React.FC<{
    children: React.ReactNode
    pressAt?: number
    variant?: 'solid' | 'ghost'
    doneLabel?: React.ReactNode
    style?: React.CSSProperties
}> = ({ children, pressAt, variant = 'solid', doneLabel, style }) => {
    const frame = useCurrentFrame()
    const pressed = pressAt !== undefined && frame >= pressAt
    const squash = pressAt !== undefined ? 1 - 0.05 * Math.max(0, 1 - Math.abs(frame - pressAt) / 4) : 1
    const done = pressed && doneLabel !== undefined
    return (
        <div
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                padding: '12px 20px',
                fontSize: 18,
                lineHeight: '22px',
                fontWeight: 700,
                color: done ? C.green : variant === 'solid' ? '#fff' : C.accent,
                background: done ? 'transparent' : variant === 'solid' ? C.accent : 'transparent',
                border: `1px solid ${done ? C.green : C.accent}`,
                transform: `scale(${squash})`,
                ...style
            }}
        >
            {done ? doneLabel : children}
        </div>
    )
}

/** Keyboard key that dips when pressed at `pressAt`. */
export const Key: React.FC<{ label: string; pressAt: number; x: number; y: number; at?: number; out?: number }> = ({ label, pressAt, x, y, at = 0, out }) => {
    const frame = useCurrentFrame()
    const pop = usePop(at)
    if (frame < at) return null
    const down = Math.max(0, 1 - Math.abs(frame - pressAt) / 5)
    const lit = frame >= pressAt - 1 && frame < pressAt + 10
    const leave = out === undefined ? 0 : tween(frame, out, out + 6)
    if (leave >= 1) return null
    return (
        <div
            style={{
                position: 'absolute',
                left: x,
                top: y,
                transform: `translate(-50%, -50%) scale(${pop * (1 - leave * 0.2)})`,
                opacity: 1 - leave,
                display: 'flex',
                gap: 10
            }}
        >
            {label.split('+').map((part) => (
                <div
                    key={part}
                    style={{
                        minWidth: 72,
                        padding: '14px 18px',
                        textAlign: 'center',
                        fontSize: 26,
                        fontWeight: 600,
                        color: lit ? '#fff' : C.text,
                        background: lit ? C.accent : C.panel,
                        border: `1px solid ${lit ? C.accent : C.lineStrong}`,
                        boxShadow: `0 ${8 - down * 6}px 0 ${C.deep}`,
                        transform: `translateY(${down * 6}px)`
                    }}
                >
                    {part}
                </div>
            ))}
        </div>
    )
}

/** Text that types out from `at`. */
export const Typed: React.FC<{ text: string; at: number; cps?: number; caret?: boolean }> = ({ text, at, cps = 40, caret = true }) => {
    const frame = useCurrentFrame()
    const { fps } = useVideoConfig()
    const count = Math.max(0, Math.floor(((frame - at) / fps) * cps))
    const shown = text.slice(0, count)
    const typing = count > 0 && count < text.length
    return (
        <>
            {shown}
            {caret && (typing || (frame >= at && frame % 30 < 15)) && <span style={{ color: C.accent }}>▍</span>}
        </>
    )
}

/** Pasted text: appears in one go at `at` with a brief highlight. */
export const Pasted: React.FC<{ text: string; at: number }> = ({ text, at }) => {
    const frame = useCurrentFrame()
    if (frame < at) return null
    const glow = 1 - tween(frame, at, at + 18)
    return <span style={{ background: `rgba(195, 15, 69, ${0.45 * glow})` }}>{text}</span>
}

/** Something on screen worth screenshotting: a little scene of blocks. */
export const Backdrop: React.FC = () => (
    <div style={{ position: 'absolute', inset: 0 }}>
        <div style={{ position: 'absolute', left: 90, top: 69, width: 780, height: 382, background: C.panel, border: `1px solid ${C.line}` }}>
            <div style={{ position: 'absolute', left: 40, top: 40, width: 300, height: 26, background: C.line }} />
            <div style={{ position: 'absolute', left: 40, top: 86, width: 220, height: 14, background: C.line, opacity: 0.6 }} />
            <div style={{ position: 'absolute', left: 40, top: 110, width: 260, height: 14, background: C.line, opacity: 0.6 }} />
            <div
                style={{
                    position: 'absolute',
                    left: 370,
                    top: 40,
                    width: 368,
                    height: 300,
                    background: `linear-gradient(135deg, ${C.accent} 0%, #5a1030 55%, #241a22 100%)`
                }}
            >
                <svg viewBox="0 0 100 100" width={180} height={180} style={{ position: 'absolute', left: 95, top: 60 }}>
                    <path d="M20 85 L20 30 L35 45 Q50 38 65 45 L80 30 L80 85 Z" fill="#1b1a1a" />
                    <circle cx="38" cy="62" r="6" fill="#fff0f3" />
                    <circle cx="62" cy="62" r="6" fill="#fff0f3" />
                </svg>
            </div>
            <div style={{ position: 'absolute', left: 40, top: 160, width: 290, height: 180, border: `1px solid ${C.line}` }} />
        </div>
    </div>
)

/** Drag a selection from (x1,y1) to (x2,y2) between frames `from`/`to`; everything else dims. */
export const Selection: React.FC<{ x1: number; y1: number; x2: number; y2: number; from: number; to: number; flashAt: number }> = ({
    x1,
    y1,
    x2,
    y2,
    from,
    to,
    flashAt
}) => {
    const frame = useCurrentFrame()
    if (frame < from - 6) return null
    const dim = tween(frame, from - 6, from) * (1 - tween(frame, flashAt, flashAt + 8))
    const t = tween(frame, from, to)
    const x = x1
    const y = y1
    const w = (x2 - x1) * t
    const h = (y2 - y1) * t
    const flash = frame >= flashAt ? 1 - tween(frame, flashAt, flashAt + 10) : 0
    return (
        <>
            <div
                style={{
                    position: 'absolute',
                    left: x,
                    top: y,
                    width: w,
                    height: h,
                    boxShadow: `0 0 0 2000px rgba(0,0,0,${0.55 * dim})`,
                    border: frame < flashAt + 6 ? `2px dashed ${C.text}` : 'none',
                    opacity: frame < flashAt + 8 ? 1 : 0
                }}
            />
            {flash > 0 && <AbsoluteFill style={{ background: '#fff', opacity: flash * 0.6 }} />}
        </>
    )
}

/** "Link copied" card that slides in from the top right. */
export const Toast: React.FC<{ at: number; url?: string }> = ({ at, url = 'femboyz.cloud/7111HNKA' }) => {
    const frame = useCurrentFrame()
    const pop = usePop(at, 16)
    if (frame < at) return null
    return (
        <div
            style={{
                position: 'absolute',
                right: 28,
                top: 28,
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                padding: '18px 22px',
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
                <div style={{ fontSize: 24, color: C.muted, fontFamily: monoFamily, marginTop: 6 }}>{url}</div>
            </div>
        </div>
    )
}

/** The last step every desktop tutorial shares: press the key, drag a box, get a link. */
export const ShotStep: React.FC<{ keyLabel: string }> = ({ keyLabel }) => (
    <>
        <Backdrop />
        <Key label={keyLabel} pressAt={14} x={480} y={260} out={22} />
        <Selection x1={447} y1={96} x2={843} y2={424} from={30} to={58} flashAt={66} />
        <Cursor
            path={[
                { f: 18, x: 447, y: 96 },
                { f: 30, x: 447, y: 96 },
                { f: 58, x: 843, y: 424 },
                { f: 90, x: 843, y: 424 }
            ]}
            clicks={[30]}
            hideAfter={66}
        />
        <Toast at={72} />
    </>
)

/** Monospace one-liner box with a Copy button, like the site's dropdown. */
export const CommandCard: React.FC<{ text: string; copyAt: number; x: number; y: number; w: number }> = ({ text, copyAt, x, y, w }) => (
    <div style={{ position: 'absolute', left: x, top: y, width: w, display: 'flex', gap: 14, alignItems: 'stretch' }}>
        <div
            style={{
                flex: 1,
                padding: '16px 18px',
                fontFamily: monoFamily,
                fontSize: 18,
                lineHeight: 1.5,
                color: C.text,
                background: C.deep,
                border: `1px solid ${C.line}`,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
            }}
        >
            {text}
        </div>
        <Btn variant="ghost" pressAt={copyAt} doneLabel="✓ Copied">
            Copy
        </Btn>
    </div>
)
