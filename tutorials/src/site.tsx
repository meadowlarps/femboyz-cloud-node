// femboyz.cloud itself, as it looks with the Screenshots dropdown open, inside a plain browser window.
// Sizes follow the real CSS (client/src/routes/+layout.svelte, client/src/lib/ScreenshotsMenu.svelte) at 1 rem = 16 px.
import React from 'react'
import { Img, staticFile, useCurrentFrame } from 'remotion'
import { C, fontFamily, pressed, tween } from './kit'

export type ToolId = 'sharex' | 'linux' | 'macos' | 'iphone'
const TABS: { id: ToolId; label: string }[] = [
    { id: 'sharex', label: 'ShareX' },
    { id: 'linux', label: 'Linux' },
    { id: 'macos', label: 'macOS' },
    { id: 'iphone', label: 'iPhone' }
]

const ACTIONS: Record<ToolId, { kind: 'download' | 'copy'; label: string; hint?: string }> = {
    sharex: { kind: 'download', label: 'Download ShareX config' },
    linux: { kind: 'copy', label: 'Copy command', hint: 'Flameshot, curl, xclip or wl-copy' },
    macos: { kind: 'copy', label: 'Copy command', hint: 'Turn on Shortcuts → Settings → Advanced → Allow Running Scripts' },
    iphone: { kind: 'copy', label: 'Copy URL' }
}

export const BROWSER_TOP = 84 // tab strip + toolbar

/** A neutral Chromium-style dark browser window. `children` is the page, drawn from (0, 0) below the toolbar. */
export const Browser: React.FC<{ x: number; y: number; w: number; h: number; url?: string; children: React.ReactNode; overlay?: React.ReactNode }> = ({
    x,
    y,
    w,
    h,
    url = 'femboyz.cloud',
    children,
    overlay
}) => (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 10, overflow: 'hidden', background: '#1f1f22', boxShadow: '0 24px 70px #000a', border: '1px solid #ffffff1a', fontFamily }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 40 }}>
            <div style={{ position: 'absolute', left: 12, top: 8, width: 230, height: 32, borderRadius: '8px 8px 0 0', background: '#36363a', display: 'flex', alignItems: 'center', gap: 9, padding: '0 12px', fontSize: 12.5, color: '#e8e8ea' }}>
                <span style={{ width: 14, height: 14, borderRadius: 3, background: C.accent }} />
                femboyz.cloud
                <span style={{ marginLeft: 'auto', color: '#aaa', fontSize: 14 }}>×</span>
            </div>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 40, height: 44, background: '#36363a', display: 'flex', alignItems: 'center', gap: 14, padding: '0 14px', color: '#c8c8cc' }}>
            <Glyph d="M15 6l-6 6 6 6" />
            <Glyph d="M9 6l6 6-6 6" dim />
            <Glyph d="M19 12a7 7 0 1 1-2.1-5M19 4v4h-4" />
            <div style={{ flex: 1, height: 30, borderRadius: 15, background: '#1f1f22', display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px', fontSize: 14, color: '#e8e8ea' }}>
                <Glyph d="M5 8h14M5 16h14M9 5v6M15 13v6" size={15} />
                {url}
            </div>
            <Glyph d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" />
            <Glyph d="M12 5.5v.01M12 12v.01M12 18.5v.01" bold />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: BROWSER_TOP, bottom: 0, background: C.bg, overflow: 'hidden' }}>{children}</div>
        {overlay}
    </div>
)

const Glyph: React.FC<{ d: string; size?: number; dim?: boolean; bold?: boolean }> = ({ d, size = 20, dim, bold }) => (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={bold ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round" style={{ opacity: dim ? 0.4 : 1, flex: 'none' }}>
        <path d={d} />
    </svg>
)

/** Where things are on the desktop page, relative to the page's top left, for a page `w` wide. */
export function siteLayout(w: number) {
    const buttonsW = 3 * 165 + 2 * 12
    const shotsX = w - 24 - buttonsW
    const panelX = shotsX + 165 - 448
    const panelY = 30 + 52 + 12
    return {
        shotsX,
        panelX,
        panelY,
        panelW: 448,
        panelH: 388,
        /** centre of the action button */
        action: { x: panelX + 12 + 100, y: panelY + 334 + 21 }
    }
}

/** The desktop home page with the Screenshots dropdown open on `tab`; the action button is clicked at `pressAt`. */
export const SitePage: React.FC<{ w: number; h: number; tab: ToolId; pressAt?: number }> = ({ w, h, tab, pressAt }) => {
    const L = siteLayout(w)
    return (
        <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, fontFamily, color: C.text }}>
            <Img src={staticFile('logo.webp')} style={{ position: 'absolute', left: 24, top: 24, width: 256, height: 64 }} />
            {['Screenshots', 'Mail', 'Account'].map((label, i) => (
                <div
                    key={label}
                    style={{
                        position: 'absolute',
                        left: L.shotsX + i * 177,
                        top: 30,
                        width: 165,
                        height: 52,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 10,
                        fontSize: 15,
                        letterSpacing: '0.02em',
                        color: i === 0 ? '#fff' : '#9e9699',
                        border: `1px solid ${i === 0 ? '#fff' : '#5b5357'}`
                    }}
                >
                    <HeaderIcon i={i} />
                    {label}
                </div>
            ))}
            <div style={{ position: 'absolute', left: 24, right: 24, top: 112, height: 1, background: C.line }} />
            <UploadCard x={24} y={144} />
            <div style={{ position: 'absolute', left: L.panelX, top: L.panelY }}>
                <Dropdown tab={tab} width={L.panelW} pressAt={pressAt} />
            </div>
        </div>
    )
}

const HeaderIcon: React.FC<{ i: number }> = ({ i }) => (
    <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
        {i === 0 && (
            <>
                <path d="M3 8V4.5A1.5 1.5 0 0 1 4.5 3H8M16 3h3.5A1.5 1.5 0 0 1 21 4.5V8M21 16v3.5a1.5 1.5 0 0 1-1.5 1.5H16M8 21H4.5A1.5 1.5 0 0 1 3 19.5V16" />
                <circle cx="12" cy="12" r="3.25" />
            </>
        )}
        {i === 1 && (
            <>
                <rect x="3" y="5" width="18" height="14" rx="1" />
                <path d="m3.5 6 8.5 7 8.5-7" />
            </>
        )}
        {i === 2 && (
            <>
                <circle cx="12" cy="8.5" r="3.5" />
                <path d="M5 19.5c.8-3.3 3.6-5.5 7-5.5s6.2 2.2 7 5.5" />
            </>
        )}
    </svg>
)

const UploadCard: React.FC<{ x: number; y: number }> = ({ x, y }) => (
    <div style={{ position: 'absolute', left: x, top: y, width: 380, height: 430, border: `2px solid ${C.accent}`, background: '#211f1f', padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <div style={{ display: 'flex', padding: 4, border: '1px solid #3b3538', background: '#171515', fontSize: 13 }}>
                {['Files', 'Link', 'Note'].map((t, i) => (
                    <span key={t} style={{ padding: '6px 14px', background: i === 0 ? C.accent : 'none', color: i === 0 ? '#fff' : '#8a8385' }}>
                        {t}
                    </span>
                ))}
            </div>
        </div>
        <div style={{ marginTop: 18, fontSize: 22, fontWeight: 700, color: '#5d5658', paddingBottom: 8, borderBottom: '1px dashed #4a4346' }}>Untitled upload</div>
        <div style={{ marginTop: 10, fontSize: 13, color: '#5d5658' }}>Description</div>
        <div style={{ marginTop: 16, height: 150, border: '2px dashed #4a4346', display: 'grid', placeItems: 'center', fontSize: 15, fontWeight: 700 }}>Drop files or browse</div>
        <div style={{ marginTop: 20, height: 46, display: 'grid', placeItems: 'center', background: '#7a1233', color: '#d9a3b4', fontSize: 18, fontWeight: 800 }}>Upload!</div>
    </div>
)

/** The dropdown panel itself (448 px wide on desktop). */
export const Dropdown: React.FC<{ tab: ToolId; width: number; pressAt?: number }> = ({ tab, width, pressAt }) => {
    const frame = useCurrentFrame()
    const index = TABS.findIndex((t) => t.id === tab)
    const inner = width - 24
    const action = ACTIONS[tab]
    const done = pressAt !== undefined && frame >= pressAt
    const squash = 1 - 0.05 * pressed(frame, pressAt)
    return (
        <div style={{ width, padding: 12, background: C.bg, border: `1px solid ${C.lineStrong}`, boxShadow: '0 24px 48px #0009', fontFamily }}>
            <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', padding: 4, border: '1px solid #3b3538', background: '#171515' }}>
                <span style={{ position: 'absolute', top: 4, bottom: 4, left: 4 + (index * (inner - 10)) / 4, width: (inner - 10) / 4, background: C.accent }} />
                {TABS.map((t) => (
                    <span key={t.id} style={{ position: 'relative', padding: '6px 0', textAlign: 'center', fontSize: 13, color: t.id === tab ? '#fff' : '#8a8385' }}>
                        {t.label}
                    </span>
                ))}
            </div>
            <div
                style={{
                    position: 'relative',
                    marginTop: 12,
                    height: (inner * 600) / 960,
                    background: '#121111',
                    border: `1px solid ${C.line}`,
                    backgroundImage: `radial-gradient(${C.line} 1px, transparent 1px)`,
                    backgroundSize: '12px 12px',
                    overflow: 'hidden'
                }}
            >
                <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: (inner * 80) / 960, background: C.deep, borderTop: `1px solid ${C.line}`, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px' }}>
                    <span style={{ width: 16, height: 16, background: C.accent }} />
                    <span style={{ width: 120, height: 8, background: '#3a3437' }} />
                </div>
            </div>
            <div style={{ marginTop: 12, minHeight: 42, display: 'flex', alignItems: 'center', gap: 12 }}>
                {action.kind === 'download' ? (
                    <span
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '10px 14px',
                            fontSize: 14,
                            fontWeight: 700,
                            color: '#fff',
                            background: C.accent,
                            transform: `scale(${squash})`
                        }}
                    >
                        <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                            <path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" />
                        </svg>
                        {action.label}
                    </span>
                ) : (
                    <span
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 7,
                            padding: '8px 14px',
                            fontSize: 14,
                            fontWeight: 700,
                            color: done ? C.green : C.accent,
                            border: `1px solid ${done ? C.green : C.accent}`,
                            transform: `scale(${squash})`,
                            whiteSpace: 'nowrap'
                        }}
                    >
                        <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                            {done ? (
                                <path d="m5 12 4 4L19 6" />
                            ) : (
                                <>
                                    <rect x="9" y="9" width="11" height="11" rx="1.5" />
                                    <path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" />
                                </>
                            )}
                        </svg>
                        {done ? 'Copied' : action.label}
                    </span>
                )}
                {action.hint && <span style={{ flex: 1, fontSize: 12.5, lineHeight: 1.4, color: '#8a8285' }}>{action.hint}</span>}
            </div>
        </div>
    )
}

/** The phone-width page: header with square buttons, the dropdown spanning the width. 390 wide. */
export const MobileSitePage: React.FC<{ tab: ToolId; pressAt?: number }> = ({ tab, pressAt }) => (
    <div style={{ position: 'absolute', inset: 0, background: C.bg, fontFamily, color: C.text }}>
        <Img src={staticFile('logo.webp')} style={{ position: 'absolute', left: 16, top: 16, width: 156, height: 39, marginTop: 4.5 }} />
        {[0, 1, 2].map((i) => (
            <div
                key={i}
                style={{
                    position: 'absolute',
                    left: 390 - 16 - 48 * 3 - 8 * 2 + i * 56,
                    top: 16,
                    width: 48,
                    height: 48,
                    display: 'grid',
                    placeItems: 'center',
                    color: i === 0 ? '#fff' : '#9e9699',
                    border: `1px solid ${i === 0 ? '#fff' : '#5b5357'}`
                }}
            >
                <HeaderIcon i={i} />
            </div>
        ))}
        <div style={{ position: 'absolute', left: 16, right: 16, top: 80, height: 1, background: C.line }} />
        <div style={{ position: 'absolute', left: 16, top: 88 }}>
            <Dropdown tab={tab} width={358} pressAt={pressAt} />
        </div>
    </div>
)

/** A browser downloads bubble listing one finished file, under the toolbar's download button. */
export const DownloadsBubble: React.FC<{ at: number; hoverAt?: number; x: number; y: number; name: string }> = ({ at, hoverAt, x, y, name }) => {
    const frame = useCurrentFrame()
    if (frame < at) return null
    const show = tween(frame, at, at + 8)
    const hover = hoverAt !== undefined && frame >= hoverAt
    return (
        <div
            style={{
                position: 'absolute',
                left: x,
                top: y,
                width: 340,
                padding: '10px 0',
                borderRadius: 10,
                background: '#2b2b2f',
                border: '1px solid #ffffff1c',
                boxShadow: '0 16px 40px #000b',
                fontFamily,
                color: '#e8e8ea',
                opacity: show,
                transform: `translateY(${(1 - show) * -8}px)`
            }}
        >
            <div style={{ padding: '4px 16px 10px', fontSize: 14, fontWeight: 600 }}>Recent downloads</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 16px', background: hover ? '#3a3a40' : 'transparent' }}>
                <svg viewBox="0 0 24 24" width={30} height={30} fill="none" stroke="#c8c8cc" strokeWidth={1.4} strokeLinejoin="round">
                    <path d="M6 2.5h8.5l4 4v15H6z" />
                    <path d="M14.5 2.5v4h4" />
                </svg>
                <div>
                    <div style={{ fontSize: 14 }}>{name}</div>
                    <div style={{ fontSize: 12, color: '#a8a8ae', marginTop: 2 }}>303 B • Done</div>
                </div>
            </div>
        </div>
    )
}
