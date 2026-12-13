// Linux: GNOME Settings 50 (Ubuntu 26.04, dark) and Flameshot. Positions, colors and labels come from
// screenshots of the real panels: Keyboard → View and Customize Shortcuts → Custom Shortcuts → Add Shortcut…
// Print alone is GNOME's own screenshot key (Settings asks to Replace it), so the video binds Ctrl+Print.
// Flameshot only hands over the picture after Enter (or its ✓ button).
import React from 'react'
import { Sequence, useCurrentFrame } from 'remotion'
import { CatPhoto, Camera, Caret, CrossCursor, Cue, CueBar, Cursor, DimHole, dragRect, fontFamily, Frame, KeyCombo, Pasted, pressed, Stage, Step, Toast, tween, Typed, usePop } from './kit'
import { Browser, BROWSER_TOP, SitePage, siteLayout } from './site'

const G = {
    win: '#222226',
    sidebar: '#2e2e32',
    card: '#333337',
    cardSep: '#212125',
    selected: '#424246',
    control: '#38383b',
    text: '#ffffff',
    muted: '#a2a2a4',
    accent: '#ed5b00',
    border: '#434346',
    purple: '#740096'
}

const LINUX_CMD_TAIL = `| tr -d "\\n" | if [ -n "$WAYLAND_DISPLAY" ]; then wl-copy; else xclip -selection clipboard; fi'`

// The Settings window is drawn in the coordinates of the captures (window at 5,5, 970×630);
// this offset puts it on the 1280×720 screen.
const OFF = { x: 150, y: 45 }
const g = (x: number, y: number) => ({ x: x + OFF.x, y: y + OFF.y })

// ---------- desktop ----------

const TopBar: React.FC = () => (
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1280, height: 32, background: '#000', color: '#fff', fontFamily, fontSize: 14, fontWeight: 600 }}>
        <div style={{ position: 'absolute', left: 12, top: 12, display: 'flex', gap: 5, alignItems: 'center' }}>
            <span style={{ width: 30, height: 8, borderRadius: 4, background: '#fff' }} />
            <span style={{ width: 7, height: 7, borderRadius: 4, background: '#888' }} />
            <span style={{ width: 7, height: 7, borderRadius: 4, background: '#888' }} />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 7, textAlign: 'center' }}>Dec 13 14:32</div>
        <div style={{ position: 'absolute', right: 14, top: 9, display: 'flex', gap: 12 }}>
            {['M3 9a13 13 0 0 1 18 0M6.5 12.5a8 8 0 0 1 11 0M10 16a3 3 0 0 1 4 0', 'M4 10v4h3l4 3V7L7 10zM15 9a4 4 0 0 1 0 6', 'M3 8h16v8H3zM21 11v2'].map((d) => (
                <svg key={d} viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <path d={d} />
                </svg>
            ))}
        </div>
    </div>
)

const GnomeDesktop: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1280, height: 720, overflow: 'hidden', fontFamily, background: 'linear-gradient(135deg, #2c0f2b 0%, #5b1a3a 45%, #b9452b 100%)' }}>
        <div style={{ position: 'absolute', left: 700, top: -200, width: 900, height: 900, borderRadius: '50%', background: 'radial-gradient(#f08a4b55, transparent 60%)' }} />
        {children}
        <TopBar />
    </div>
)

// ---------- Settings window pieces ----------

const Icon: React.FC<{ d: string; size?: number; color?: string; w?: number }> = ({ d, size = 16, color = '#fff', w = 1.8 }) => (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}>
        <path d={d} />
    </svg>
)

const SIDEBAR: ({ label: string; y: number; d: string } | { sep: number })[] = [
    { sep: 82 },
    { label: 'Apps', y: 108, d: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z' },
    { label: 'Notifications', y: 151, d: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20h4' },
    { label: 'Search', y: 194, d: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20' },
    { label: 'Online Accounts', y: 237, d: 'M16 12a4 4 0 1 1-1.2-2.8M16 8v5a2.5 2.5 0 0 0 5 0v-1a9 9 0 1 0-3.5 7.1' },
    { label: 'Wellbeing', y: 280, d: 'M12 4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6 20c0-5 2.5-8 6-8s6 3 6 8M8 14c-2 0-3 1-3 3' },
    { sep: 310 },
    { label: 'Mouse & Touchpad', y: 336, d: 'M8 5h8v14H8zM12 5v5' },
    { label: 'Keyboard', y: 379, d: 'M3 7h18v10H3zM6 10h1M9 10h1M12 10h1M15 10h1M18 10h0M7 14h10' },
    { label: 'Color Management', y: 422, d: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM16 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8z' },
    { label: 'Printers', y: 465, d: 'M7 9V4h10v5M6 17H4v-8h16v8h-2M7 14h10v6H7z' },
    { sep: 495 },
    { label: 'Accessibility', y: 521, d: 'M12 3.5a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM5 9l7 1.5L19 9M12 10.5V15l-3 6M12 15l3 6' },
    { label: 'Privacy & Security', y: 564, d: 'M9 20v-6a3 3 0 0 1 6 0v6M6 12V9a6 6 0 0 1 12 0v3M5 12h14v8H5z' },
    { label: 'System', y: 607, d: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8' }
]

const Card: React.FC<{ x: number; y: number; w: number; rows: React.ReactNode[]; rowH?: number }> = ({ x, y, w, rows, rowH = 55 }) => (
    <div style={{ position: 'absolute', left: x, top: y, width: w, borderRadius: 12, background: G.card, overflow: 'hidden', boxShadow: '0 1px 2px #0005' }}>
        {rows.map((r, i) => (
            <div key={i} style={{ height: rowH, display: 'flex', alignItems: 'center', gap: 12, padding: '0 14px', fontSize: 14.5, borderTop: i ? `1px solid ${G.cardSep}` : 'none' }}>
                {r}
            </div>
        ))}
    </div>
)

const Chevron = () => <Icon d="M9 6l6 6-6 6" size={18} w={2.2} />

const Heading: React.FC<{ y: number; title: string; sub?: string[] }> = ({ y, title, sub }) => (
    <div style={{ position: 'absolute', left: 332, top: y - 10, width: 557 }}>
        <div style={{ fontSize: 14.5, fontWeight: 700 }}>{title}</div>
        {sub?.map((s) => (
            <div key={s} style={{ fontSize: 14, lineHeight: '18px', color: G.muted, marginTop: 4 }}>
                {s}
            </div>
        ))}
    </div>
)

const Radio: React.FC<{ on?: boolean }> = ({ on }) => (
    <span style={{ width: 20, height: 20, borderRadius: '50%', border: on ? 'none' : '2px solid #5c5c60', background: on ? G.accent : 'transparent', display: 'grid', placeItems: 'center' }}>
        {on && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff' }} />}
    </span>
)

const WinButton: React.FC<{ x: number; d: string }> = ({ x, d }) => (
    <span style={{ position: 'absolute', left: x - 12, top: 15, width: 24, height: 24, borderRadius: '50%', background: G.control, display: 'grid', placeItems: 'center' }}>
        <Icon d={d} size={12} w={2.6} />
    </span>
)

/** Settings → Keyboard, scrolled to the bottom; `children` are the dialogs drawn over it. */
const SettingsWindow: React.FC<{ rowPressAt?: number; dim?: number; children?: React.ReactNode }> = ({ rowPressAt, dim = 0, children }) => {
    const frame = useCurrentFrame()
    return (
        <div style={{ position: 'absolute', left: OFF.x, top: OFF.y, width: 980, height: 640, fontFamily, color: G.text }}>
            <div style={{ position: 'absolute', left: 5, top: 5, width: 970, height: 630, borderRadius: 12, overflow: 'hidden', background: G.win, border: `1px solid ${G.border}`, boxShadow: '0 20px 60px #000b' }}>
                {/* sidebar */}
                <div style={{ position: 'absolute', left: 0, top: 0, width: 241, height: '100%', background: G.sidebar }}>
                    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 46, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 14px 0 15px' }}>
                        <Icon d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20" size={18} w={2.2} />
                        <span style={{ fontSize: 15, fontWeight: 700 }}>Settings</span>
                        <Icon d="M4 7h16M4 12h16M4 17h16" size={18} w={2.2} />
                    </div>
                    {SIDEBAR.map((it, i) =>
                        'sep' in it ? (
                            <div key={i} style={{ position: 'absolute', left: 6, right: 6, top: it.sep - 5, height: 1, background: '#4d4d51' }} />
                        ) : (
                            <div
                                key={i}
                                style={{
                                    position: 'absolute',
                                    left: 6,
                                    right: 6,
                                    top: it.y - 5 - 20,
                                    height: 40,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 12,
                                    padding: '0 16px',
                                    borderRadius: 8,
                                    fontSize: 14.5,
                                    background: it.label === 'Keyboard' ? G.selected : 'transparent'
                                }}
                            >
                                <Icon d={it.d} size={17} />
                                {it.label}
                            </div>
                        )
                    )}
                </div>
                {/* content */}
                <div style={{ position: 'absolute', left: 241, right: 0, top: 0, height: 46, display: 'grid', placeItems: 'center', fontSize: 15, fontWeight: 700 }}>Keyboard</div>
                <WinButton x={873} d="M7 12h10" />
                <WinButton x={910} d="M7 7h10v10H7z" />
                <WinButton x={947} d="M7 7l10 10M17 7 7 17" />
                <div style={{ position: 'absolute', left: -5, top: -5 }}>
                    <Card x={332} y={58} w={557} rowH={44} rows={[<span style={{ margin: '0 auto', fontWeight: 700, display: 'flex', gap: 8, alignItems: 'center' }}>＋ Add Input Source</span>]} />
                    <Heading y={133} title="Input Source Switching" sub={['Input sources can be switched using the Super+Space keyboard shortcut.', 'This can be changed in the keyboard shortcut settings.']} />
                    <Card
                        x={332}
                        y={198}
                        w={557}
                        rows={[
                            <>
                                <Radio on /> Use the same source for all windows
                            </>,
                            <>
                                <Radio /> Switch input sources individually for each window
                            </>
                        ]}
                    />
                    <Heading y={338} title="Special Character Entry" sub={['Methods for entering symbols and letter variants using the keyboard']} />
                    <Card
                        x={332}
                        y={384}
                        w={557}
                        rows={[
                            <>
                                Alternate Characters Key<span style={{ marginLeft: 'auto', color: G.muted }}>Default</span>
                                <Chevron />
                            </>,
                            <>
                                Compose Key<span style={{ marginLeft: 'auto', color: G.muted }}>Disabled</span>
                                <Chevron />
                            </>
                        ]}
                    />
                    <Heading y={533} title="Keyboard Shortcuts" />
                    <div style={{ transform: `scale(${1 - 0.02 * pressed(frame, rowPressAt)})`, transformOrigin: '610px 584px' }}>
                        <Card
                            x={332}
                            y={557}
                            w={557}
                            rows={[
                                <>
                                    View and Customize Shortcuts
                                    <span style={{ marginLeft: 'auto' }} />
                                    <Chevron />
                                </>
                            ]}
                        />
                    </div>
                </div>
                <div style={{ position: 'absolute', left: 962, top: 115, width: 4, height: 505, borderRadius: 2, background: '#39393c' }} />
                {dim > 0 && <div style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${0.5 * dim})` }} />}
            </div>
            {children}
        </div>
    )
}

/** An adw dialog floating over the window, in capture coordinates. */
const Dialog: React.FC<{ x: number; y: number; w: number; h: number; at: number; children: React.ReactNode; dim?: number }> = ({ x, y, w, h, at, children, dim = 0 }) => {
    const frame = useCurrentFrame()
    const pop = usePop(at, 18)
    if (frame < at) return null
    return (
        <div
            style={{
                position: 'absolute',
                left: x,
                top: y,
                width: w,
                height: h,
                borderRadius: 12,
                overflow: 'hidden',
                background: G.win,
                border: `1px solid ${G.border}`,
                boxShadow: '0 16px 50px #000c',
                opacity: pop,
                transform: `scale(${0.95 + 0.05 * pop})`
            }}
        >
            <div style={{ position: 'absolute', left: -x, top: -y }}>{children}</div>
            {dim > 0 && <div style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${0.5 * dim})` }} />}
        </div>
    )
}

const CloseButton: React.FC<{ x: number; y: number }> = ({ x, y }) => (
    <span style={{ position: 'absolute', left: x - 12, top: y - 12, width: 24, height: 24, borderRadius: '50%', background: G.control, display: 'grid', placeItems: 'center' }}>
        <Icon d="M7 7l10 10M17 7 7 17" size={12} w={2.6} />
    </span>
)

const CATEGORIES = ['Accessibility', 'Launchers', 'Navigation', 'Screenshots', 'Sound and Media', 'System', 'Typing', 'Windows', 'Custom Shortcuts']

/** "Keyboard Shortcuts": search on top, the category list scrolls by 234 px between `scrollFrom` and `scrollTo`. */
const ShortcutsList: React.FC<{ scrollFrom: number; scrollTo: number; pressAt: number }> = ({ scrollFrom, scrollTo, pressAt }) => {
    const frame = useCurrentFrame()
    const scroll = 234 * tween(frame, scrollFrom, scrollTo)
    return (
        <>
            <div style={{ position: 'absolute', left: 192, top: 137, width: 596, height: 451, overflow: 'hidden' }}>
                <div style={{ position: 'absolute', left: -192, top: -137 - scroll }}>
                    <div style={{ transform: `scale(${1 - 0.02 * pressed(frame, pressAt)})`, transformOrigin: '490px 626px' }}>
                        <Card x={232} y={160} w={516} rows={CATEGORIES.map((c) => <>{c}<span style={{ marginLeft: 'auto' }} /><Chevron /></>)} />
                    </div>
                    <Card
                        x={232}
                        y={678}
                        w={516}
                        rowH={54}
                        rows={[
                            <>
                                <span>
                                    Activities Overview Shortcut
                                    <div style={{ fontSize: 11.5, color: G.muted }}>Use the Super key to open the overview</div>
                                </span>
                                <span style={{ marginLeft: 'auto', width: 46, height: 26, borderRadius: 13, background: G.accent, position: 'relative' }}>
                                    <span style={{ position: 'absolute', right: 3, top: 3, width: 20, height: 20, borderRadius: '50%', background: '#fff' }} />
                                </span>
                            </>
                        ]}
                    />
                    <Card x={232} y={756} w={516} rowH={44} rows={[<span style={{ margin: '0 auto', color: '#ff7b63', fontWeight: 700 }}>Reset All…</span>]} />
                </div>
            </div>
            <div style={{ position: 'absolute', left: 192, top: 51, width: 596, height: 86, borderBottom: scroll > 2 ? '1px solid #0006' : 'none' }}>
                <div style={{ position: 'absolute', left: 0, right: 0, top: 10, textAlign: 'center', fontSize: 15, fontWeight: 700 }}>Keyboard Shortcuts</div>
                <CloseButton x={575} y={21} />
                <div style={{ position: 'absolute', left: 99, top: 46, width: 398, height: 32, borderRadius: 8, background: G.control, outline: '2px solid #ed5b0080', display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', fontSize: 14.5, color: G.muted }}>
                    <Icon d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20" size={16} w={2.2} color="#ddd" />
                    <Caret color="#fff" />
                    Search shortcuts
                </div>
            </div>
        </>
    )
}

const KeyboardArt: React.FC<{ big?: boolean }> = ({ big }) =>
    big ? (
        <div style={{ position: 'absolute', left: 425, top: 207, width: 128, height: 96, borderRadius: 18, background: '#9b9b9d' }}>
            {[
                [16, 16, 4],
                [24, 40, 4],
                [16, 64, 0]
            ].map(([x, y, n], r) => (
                <React.Fragment key={r}>
                    {(n ? Array.from({ length: n }) : [0, 1, 2]).map((_, i) => (
                        <span key={i} style={{ position: 'absolute', left: x! + (n ? i * 24 : i === 0 ? 0 : i === 1 ? 24 : 80), top: y, width: n || i !== 1 ? 16 : 40, height: 16, borderRadius: 4, background: G.win }} />
                    ))}
                </React.Fragment>
            ))}
        </div>
    ) : (
        <svg viewBox="0 0 250 70" width={250} height={70} style={{ position: 'absolute', left: 365, top: 298 }}>
            {[0, 1, 2].map((row) =>
                Array.from({ length: 7 }).map((_, i) => (
                    <path key={`${row}-${i}`} d={`M${2 + i * 34 + row * 6} ${36 + row * 10} h30 l2 ${10} h-34 z`} fill="#fff" stroke="#222" strokeWidth={1.5} />
                ))
            )}
            {[50, 118, 220].map((x) => (
                <path key={x} d={`M${x} 4 v18 m-7 -7 l7 7 l7 -7`} fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" />
            ))}
        </svg>
    )

const Btn: React.FC<{ x: number; w: number; label: string; tone: 'plain' | 'accent' | 'accent-off'; pressAt?: number }> = ({ x, w, label, tone, pressAt }) => {
    const frame = useCurrentFrame()
    return (
        <span
            style={{
                position: 'absolute',
                left: x,
                top: 176,
                width: w,
                height: 34,
                borderRadius: 8,
                display: 'grid',
                placeItems: 'center',
                fontSize: 14.5,
                fontWeight: 700,
                color: tone === 'accent-off' ? '#ffffff88' : '#fff',
                background: tone === 'plain' ? G.control : tone === 'accent' ? G.accent : '#883f13',
                transform: `scale(${1 - 0.05 * pressed(frame, pressAt)})`
            }}
        >
            {label}
        </span>
    )
}

const Entry: React.FC<{ y: number; label: string; focus?: boolean; children?: React.ReactNode; tail?: boolean }> = ({ y, label, focus, children, tail }) => (
    <>
        <span style={{ position: 'absolute', left: 291, width: 80, top: y + 8, textAlign: 'right', fontSize: 14.5 }}>{label}</span>
        <span
            style={{
                position: 'absolute',
                left: 383,
                top: y,
                width: 295,
                height: 34,
                borderRadius: 6,
                background: G.control,
                outline: focus ? '2px solid #ed5b0099' : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: tail ? 'flex-end' : 'flex-start',
                padding: '0 9px',
                fontSize: 14.5,
                whiteSpace: 'nowrap',
                overflow: 'hidden'
            }}
        >
            {children}
        </span>
    </>
)

const Chip: React.FC<{ k: string }> = ({ k }) => (
    <span style={{ height: 32, padding: '0 8px', borderRadius: 5, background: G.control, display: 'grid', placeItems: 'center', fontSize: 12, boxShadow: 'inset 0 -2px 0 #0004' }}>{k}</span>
)

// ---------- steps ----------

const BROWSER = { x: 60, y: 52, w: 1160, h: 620 }
const L = siteLayout(BROWSER.w)
const PAGE_Y = BROWSER.y + BROWSER_TOP
const COPY = { x: BROWSER.x + L.action.x - 32, y: PAGE_Y + L.action.y - 3 }

const CopyStep: React.FC = () => (
    <Camera
        shots={[
            { f: 0, x: BROWSER.x + L.panelX + 224, y: PAGE_Y + L.panelY + 200, z: 1.25 },
            { f: 12, x: BROWSER.x + L.panelX + 224, y: PAGE_Y + L.panelY + 200, z: 1.25 },
            { f: 30, x: COPY.x + 120, y: COPY.y - 40, z: 2 }
        ]}
    >
        <GnomeDesktop>
            <Browser x={BROWSER.x} y={BROWSER.y} w={BROWSER.w} h={BROWSER.h}>
                <SitePage w={BROWSER.w} h={BROWSER.h - BROWSER_TOP} tab="linux" pressAt={36} />
            </Browser>
        </GnomeDesktop>
        <Cursor
            path={[
                { f: 0, x: COPY.x + 180, y: COPY.y + 80 },
                { f: 10, x: COPY.x + 180, y: COPY.y + 80 },
                { f: 30, x: COPY.x, y: COPY.y },
                { f: 75, x: COPY.x, y: COPY.y }
            ]}
            clicks={[36]}
        />
    </Camera>
)

const OpenStep: React.FC = () => {
    const frame = useCurrentFrame()
    const listAt = 36
    const pageAt = 72
    const addAt = 104
    const row = g(610, 584)
    const custom = g(420, 392)
    const addPill = g(489, 472)
    return (
        <Camera
            shots={[
                { f: 0, x: 640, y: 365, z: 0.98 },
                { f: 14, x: 640, y: 365, z: 0.98 },
                { f: 30, x: 700, y: 560, z: 1.6 },
                { f: 40, x: 700, y: 560, z: 1.6 },
                { f: 52, x: 640, y: 420, z: 1.45 },
                { f: 72, x: 640, y: 420, z: 1.45 },
                { f: 84, x: 640, y: 400, z: 1.45 },
                { f: 104, x: 640, y: 400, z: 1.45 },
                { f: 118, x: 640, y: 362, z: 1.75 }
            ]}
        >
            <GnomeDesktop>
                <SettingsWindow rowPressAt={32} dim={tween(frame, listAt, listAt + 6)}>
                    {frame < pageAt ? (
                        <Dialog x={191} y={51} w={598} h={538} at={listAt}>
                            <ShortcutsList scrollFrom={44} scrollTo={56} pressAt={68} />
                        </Dialog>
                    ) : (
                        <Dialog x={191} y={51} w={598} h={538} at={pageAt - 1} dim={tween(frame, addAt, addAt + 6)}>
                            <CustomPage pressAt={98} />
                        </Dialog>
                    )}
                    <AddDialog at={addAt} />
                </SettingsWindow>
            </GnomeDesktop>
            <Cursor
                path={[
                    { f: 0, x: 980, y: 470 },
                    { f: 26, x: row.x, y: row.y },
                    { f: 40, x: row.x, y: row.y },
                    { f: 62, x: custom.x, y: custom.y },
                    { f: 74, x: custom.x, y: custom.y },
                    { f: 92, x: addPill.x, y: addPill.y },
                    { f: 130, x: addPill.x + 40, y: addPill.y - 120 }
                ]}
                clicks={[32, 68, 98]}
            />
        </Camera>
    )
}

const CustomPage: React.FC<{ pressAt?: number; added?: boolean }> = ({ pressAt, added }) => {
    const frame = useCurrentFrame()
    return (
        <>
            <span style={{ position: 'absolute', left: 202, top: 61 }}>
                <Icon d="M15 6l-6 6 6 6" size={20} w={2.4} />
            </span>
            <div style={{ position: 'absolute', left: 191, width: 598, top: 62, textAlign: 'center', fontSize: 15, fontWeight: 700 }}>Custom Shortcuts</div>
            <CloseButton x={767} y={72} />
            {added ? (
                <div style={{ position: 'absolute', left: 232, top: 120, width: 516, borderRadius: 12, background: G.card, overflow: 'hidden' }}>
                    <div style={{ height: 54, display: 'flex', alignItems: 'center', padding: '0 14px', fontSize: 14.5 }}>
                        femboyz.cloud
                        <span style={{ marginLeft: 'auto', color: G.muted, marginRight: 18 }}>Ctrl+Print</span>
                        <Icon d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" size={17} w={2} />
                    </div>
                    <div style={{ height: 44, display: 'grid', placeItems: 'center', fontSize: 14.5, fontWeight: 700, borderTop: `1px solid ${G.cardSep}`, background: '#39393c' }}>＋ Add Shortcut</div>
                </div>
            ) : (
                <>
                    <KeyboardArt big />
                    <div style={{ position: 'absolute', left: 191, width: 598, top: 352, textAlign: 'center', fontSize: 26, fontWeight: 800 }}>Add Custom Shortcuts</div>
                    <div style={{ position: 'absolute', left: 191, width: 598, top: 396, textAlign: 'center', fontSize: 14.5 }}>Set up custom shortcuts for launching apps, running scripts, and more</div>
                    <span
                        style={{
                            position: 'absolute',
                            left: 401,
                            top: 451,
                            width: 177,
                            height: 44,
                            borderRadius: 22,
                            background: G.accent,
                            display: 'grid',
                            placeItems: 'center',
                            fontSize: 14.5,
                            fontWeight: 700,
                            transform: `scale(${1 - 0.05 * pressed(frame, pressAt)})`
                        }}
                    >
                        Add Shortcut…
                    </span>
                </>
            )}
        </>
    )
}

// AddDialog timeline, in frames of whichever Sequence shows it: opens at `at`, then FILL times relative to the fill step.
const FILL = { nameClick: 6, nameType: 10, cmdClick: 38, paste: 47, setClick: 64, capture: 68, keys: 84, chips: 88, addClick: 110 }

const AddDialog: React.FC<{ at: number; fill?: boolean }> = ({ at, fill }) => {
    const frame = useCurrentFrame()
    if (frame < at) return null
    const t = fill ? frame : -1
    const capturing = t >= FILL.capture && t < FILL.chips
    const hasKeys = t >= FILL.chips
    const name = t >= FILL.nameType
    const cmd = t >= FILL.paste
    return (
        <Dialog x={291} y={171} w={398} h={298} at={at}>
            {capturing ? (
                <>
                    <div style={{ position: 'absolute', left: 291, width: 398, top: 182, textAlign: 'center', fontSize: 15, fontWeight: 700 }}>Add Custom Shortcut</div>
                    <CloseButton x={667} y={193} />
                    <div style={{ position: 'absolute', left: 291, width: 398, top: 226, textAlign: 'center', fontSize: 14.5 }}>Enter the new shortcut</div>
                    <KeyboardArt />
                    <div style={{ position: 'absolute', left: 331, width: 330, top: 404, fontSize: 13.5, lineHeight: '16px', color: G.muted }}>Press Esc to cancel or Backspace to disable the keyboard shortcut</div>
                </>
            ) : (
                <>
                    <Btn x={296} w={94} label="Cancel" tone="plain" />
                    <div style={{ position: 'absolute', left: 390, width: 200, top: 182, textAlign: 'center', fontSize: 15, fontWeight: 700 }}>Add Custom Shortcut</div>
                    <Btn x={590} w={94} label="Add" tone={name && cmd ? 'accent' : 'accent-off'} pressAt={fill ? FILL.addClick : undefined} />
                    <Entry y={228} label="Name" focus={t >= FILL.nameClick && t < FILL.cmdClick}>
                        {name && <Typed text="femboyz.cloud" at={FILL.nameType} caret={t < FILL.cmdClick} caretColor="#fff" />}
                    </Entry>
                    <Entry y={274} label="Command" focus={t >= FILL.cmdClick && t < FILL.setClick} tail={cmd}>
                        {cmd ? <Pasted text={LINUX_CMD_TAIL} at={FILL.paste} glow="237, 91, 0" /> : null}
                        {t >= FILL.cmdClick && t < FILL.setClick && frame % 30 < 16 && <Caret color="#fff" />}
                    </Entry>
                    <span style={{ position: 'absolute', left: 291, width: 80, top: 328, textAlign: 'right', fontSize: 14.5 }}>Shortcut</span>
                    {hasKeys ? (
                        <span style={{ position: 'absolute', left: 383, top: 320, width: 295, height: 34, display: 'flex', alignItems: 'center', gap: 10 }}>
                            <Chip k="Ctrl" />
                            <span style={{ color: G.muted }}>+</span>
                            <Chip k="Print" />
                            <span style={{ marginLeft: 'auto', marginRight: 6 }}>
                                <Icon d="M9 6h11v12H9l-6-6zM12 10l4 4M16 10l-4 4" size={18} w={2} />
                            </span>
                        </span>
                    ) : (
                        <span
                            style={{
                                position: 'absolute',
                                left: 383,
                                top: 320,
                                width: 295,
                                height: 34,
                                borderRadius: 6,
                                background: G.control,
                                display: 'grid',
                                placeItems: 'center',
                                fontSize: 14.5,
                                fontWeight: 700,
                                transform: `scale(${1 - 0.04 * pressed(frame, fill ? FILL.setClick : undefined)})`
                            }}
                        >
                            Set Shortcut…
                        </span>
                    )}
                </>
            )}
        </Dialog>
    )
}

const FillStep: React.FC = () => {
    const frame = useCurrentFrame()
    const closed = frame >= FILL.addClick + 4
    const name = g(530, 245)
    const cmd = g(530, 291)
    const set = g(530, 337)
    const add = g(637, 193)
    return (
        <>
            <Camera
                shots={[
                    { f: 0, x: 640, y: 362, z: 1.75 },
                    { f: FILL.addClick + 4, x: 640, y: 362, z: 1.75 },
                    { f: FILL.addClick + 18, x: 640, y: 230, z: 1.6 }
                ]}
            >
                <GnomeDesktop>
                    <SettingsWindow dim={1}>
                        <Dialog x={191} y={51} w={598} h={538} at={-30} dim={closed ? 0 : 1}>
                            <CustomPage added={closed} />
                        </Dialog>
                        {!closed && <AddDialog at={-30} fill />}
                    </SettingsWindow>
                </GnomeDesktop>
                <Cursor
                    path={[
                        { f: 0, x: name.x + 80, y: name.y - 60 },
                        { f: 6, x: name.x, y: name.y },
                        { f: 30, x: name.x, y: name.y },
                        { f: 38, x: cmd.x, y: cmd.y },
                        { f: 56, x: cmd.x, y: cmd.y },
                        { f: 64, x: set.x, y: set.y },
                        { f: 96, x: set.x, y: set.y },
                        { f: 108, x: add.x, y: add.y },
                        { f: 140, x: add.x, y: add.y + 60 }
                    ]}
                    clicks={[FILL.nameClick, FILL.cmdClick, FILL.setClick, FILL.addClick]}
                />
            </Camera>
            <KeyCombo keys={['Ctrl', 'V']} at={40} pressAt={46} out={56} y={462} />
            <KeyCombo keys={['Ctrl', 'Print']} at={72} pressAt={82} out={94} y={462} />
        </>
    )
}

// ---------- Flameshot ----------

const SEL = { x1: 420, y1: 190, x2: 880, y2: 520, from: 38, to: 64 }

const FlameButton: React.FC<{ x: number; y: number; d: string; hot?: boolean }> = ({ x, y, d, hot }) => (
    <span style={{ position: 'absolute', left: x - 15, top: y - 15, width: 30, height: 30, borderRadius: '50%', background: G.purple, display: 'grid', placeItems: 'center', boxShadow: hot ? '0 0 0 3px #fff8' : '0 2px 4px #0006' }}>
        <Icon d={d} size={16} w={2.2} />
    </span>
)

const TOOLS = [
    'M4 20l4-1 11-11-3-3L5 16z',
    'M5 19 19 5',
    'M19 5 6 18M6 10v8h8',
    'M5 5h14v14H5z',
    'M5 5h14v14H5z',
    'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
    'M4 20l6-2 9-9-4-4-9 9zM14 6l4 4',
    'M6 5h12M12 5v14',
    'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM11 9l2-1v8',
    'M6 6h2v2H6zM11 6h2v2h-2zM16 6h2v2h-2zM6 11h2v2H6zM11 11h2v2h-2zM16 11h2v2h-2zM6 16h2v2H6zM11 16h2v2h-2zM16 16h2v2h-2z',
    'M12 4a8 8 0 1 0 0 16z'
]
const SIDE = ['m5 12 4 4L19 6', 'M7 7l10 10M17 7 7 17', 'M17 7a7 7 0 1 0 2 5M17 3v4h-4', 'M7 7a7 7 0 1 1-2 5M7 3v4h4', 'M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3']

const ShotStep: React.FC = () => {
    const frame = useCurrentFrame()
    const open = frame >= 18 && frame < 84
    const r = dragRect(frame, SEL)
    const selected = frame >= SEL.to + 2
    const help = frame < SEL.from - 2
    const cursorPath = [
        { f: 0, x: 640, y: 560 },
        { f: 18, x: 640, y: 560 },
        { f: SEL.from - 2, x: SEL.x1, y: SEL.y1 },
        { f: SEL.from, x: SEL.x1, y: SEL.y1 },
        { f: SEL.to, x: SEL.x2, y: SEL.y2 },
        { f: 140, x: SEL.x2, y: SEL.y2 }
    ]
    return (
        <>
            <Camera shots={[{ f: 0, x: 640, y: 352, z: 0.78 }]}>
                <GnomeDesktop>
                    <CatPhoto x={240} y={80} w={800} h={540} radius={12} titleBar={46} dark={G.win} />
                </GnomeDesktop>
                {open && (
                    <>
                        {frame < SEL.from ? <div style={{ position: 'absolute', left: 0, top: 0, width: 1280, height: 720, background: 'rgba(0,0,0,0.62)' }} /> : <DimHole {...r} dim={0.62} />}
                        <div style={{ position: 'absolute', left: 0, top: 350, width: 20, height: 93, background: G.purple, color: '#fff', fontSize: 12, writingMode: 'vertical-rl', transform: 'rotate(180deg)', display: 'grid', placeItems: 'center' }}>Tool Settings</div>
                        {help && (
                            <div style={{ position: 'absolute', left: 640 - 129, top: 400 - 55, width: 258, padding: '6px 8px', background: '#510469', border: '1.5px solid #fff', borderRadius: 6, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 14, fontSize: 12.5, lineHeight: '16px', color: '#fff' }}>
                                {[
                                    ['Mouse', 'Select screenshot area'],
                                    ['Enter', 'Accept the capture'],
                                    ['Mouse Wheel', 'Change tool size'],
                                    ['Right Click', 'Show color picker'],
                                    ['Space', 'Open side panel'],
                                    ['Esc', 'Exit']
                                ].map(([k, v]) => (
                                    <React.Fragment key={k}>
                                        <b style={{ textAlign: 'right' }}>{k}</b>
                                        <span>{v}</span>
                                    </React.Fragment>
                                ))}
                            </div>
                        )}
                        {frame >= SEL.from && (
                            <>
                                <div style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, border: `1px solid ${G.purple}` }} />
                                <div style={{ position: 'absolute', left: r.x + r.w - 140, top: r.y + r.h - 26, width: 140, height: 26, background: '#740096dd', color: '#fff', fontSize: 12.5, display: 'grid', placeItems: 'center' }}>
                                    {Math.round(r.w)}x{Math.round(r.h)}+{SEL.x1}+{SEL.y1}
                                </div>
                            </>
                        )}
                        {selected && (
                            <>
                                {[
                                    [0, 0],
                                    [0.5, 0],
                                    [1, 0],
                                    [0, 0.5],
                                    [1, 0.5],
                                    [0, 1],
                                    [0.5, 1],
                                    [1, 1]
                                ].map(([a, b]) => (
                                    <span key={`${a}-${b}`} style={{ position: 'absolute', left: SEL.x1 + (SEL.x2 - SEL.x1) * a! - 5, top: SEL.y1 + (SEL.y2 - SEL.y1) * b! - 5, width: 10, height: 10, borderRadius: '50%', background: G.purple }} />
                                ))}
                                {TOOLS.map((d, i) => (
                                    <FlameButton key={i} x={SEL.x1 + 15 + i * 37} y={SEL.y2 + 22} d={d} />
                                ))}
                                {SIDE.map((d, i) => (
                                    <FlameButton key={i} x={SEL.x2 + 22} y={SEL.y1 + 75 + i * 37} d={d} hot={i === 0 && frame >= 76} />
                                ))}
                            </>
                        )}
                    </>
                )}
                {open ? <CrossCursor path={cursorPath} /> : frame < 18 && <Cursor path={cursorPath} size={30} />}
            </Camera>
            <KeyCombo keys={['Ctrl', 'Print']} at={2} pressAt={12} out={24} y={260} />
            <KeyCombo keys={['Enter']} at={70} pressAt={78} out={88} y={260} />
            <Toast at={92} />
        </>
    )
}

// ---------- the video ----------

export const LINUX_FRAMES = 480

export const Linux: React.FC = () => {
    const steps: Step[] = [
        { label: 'Copy', from: 0, to: 75 },
        { label: 'Open', from: 75, to: 205 },
        { label: 'Add', from: 205, to: 345 },
        { label: 'Screenshot', from: 345, to: LINUX_FRAMES }
    ]
    const cues: Cue[] = [
        { text: 'Copy the command', from: 0, to: 75 },
        { text: 'Settings → Keyboard → View and Customize', from: 75, to: 140 },
        { text: 'Custom Shortcuts → Add Shortcut…', from: 140, to: 205 },
        { text: 'Name it, paste the command', from: 205, to: 262 },
        { text: 'Set Shortcut… press Ctrl + Print', from: 262, to: 310 },
        { text: 'Click Add', from: 310, to: 345 },
        { text: 'Press Ctrl + Print, drag a box', from: 345, to: 410 },
        { text: 'Press Enter to upload', from: 410, to: 437 },
        { text: 'The link is on your clipboard', from: 437, to: LINUX_FRAMES }
    ]
    return (
        <Frame total={LINUX_FRAMES}>
            <Stage>
                <Sequence durationInFrames={75}>
                    <CopyStep />
                </Sequence>
                <Sequence from={75} durationInFrames={130}>
                    <OpenStep />
                </Sequence>
                <Sequence from={205} durationInFrames={140}>
                    <FillStep />
                </Sequence>
                <Sequence from={345}>
                    <ShotStep />
                </Sequence>
            </Stage>
            <CueBar steps={steps} cues={cues} />
        </Frame>
    )
}
