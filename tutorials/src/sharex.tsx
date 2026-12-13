// ShareX on Windows 11. Look and labels from ShareX 22.5 (Avalonia): ShareXTheme.axaml colors, MainWindow.axaml
// layout, MainMenuBuilder labels, the import prompt in TaskHelpers.ImportCustomUploader, the region overlay
// (20 % dim, accent border with black marching ants) and the accent-bordered toast.
// Since ShareX 19 "Upload image to host" is off by default, so the video turns it on.
import React from 'react'
import { Sequence, useCurrentFrame } from 'remotion'
import { CatPhoto, Camera, Cue, CueBar, Cursor, DimHole, dragRect, Flash, fontFamily, cascadiaFamily, Frame, KeyCombo, pressed, Stage, Step, tween, usePop } from './kit'
import { Browser, BROWSER_TOP, DownloadsBubble, SitePage, siteLayout } from './site'

const X = {
    bg: '#272727',
    panel: '#242424',
    menu: '#2B2B2B',
    toolbar: '#222222',
    border: '#1F1F1F',
    control: '#2E2E2E',
    hover: '#3A3A3A',
    sep: '#333333',
    text: '#D8DADB',
    accent: '#09AAFF',
    accentText: '#0EACFF'
}

// ---------- Windows 11 desktop ----------

const Desktop: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1280, height: 720, overflow: 'hidden', fontFamily, background: 'radial-gradient(ellipse at 30% 110%, #1d4f8f 0%, #0f2442 40%, #0a1222 75%)' }}>
        <div style={{ position: 'absolute', left: 520, top: 280, width: 900, height: 600, borderRadius: '50%', background: 'radial-gradient(#2d6cc0aa, transparent 65%)' }} />
        {children}
        <Taskbar />
    </div>
)

const Taskbar: React.FC = () => (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 48, background: '#1c1c1eee', borderTop: '1px solid #ffffff14', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <TaskIcon>
            <svg viewBox="0 0 24 24" width={22} height={22}>
                <rect x="3" y="3" width="8" height="8" rx="1.5" fill="#62b6ff" />
                <rect x="13" y="3" width="8" height="8" rx="1.5" fill="#62b6ff" />
                <rect x="3" y="13" width="8" height="8" rx="1.5" fill="#62b6ff" />
                <rect x="13" y="13" width="8" height="8" rx="1.5" fill="#62b6ff" />
            </svg>
        </TaskIcon>
        <div style={{ width: 150, height: 32, borderRadius: 16, background: '#ffffff12', display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px', fontSize: 13, color: '#bbb' }}>⌕ Search</div>
        <TaskIcon>
            <span style={{ width: 22, height: 22, borderRadius: '50%', background: 'conic-gradient(#3aa1ff, #34d399, #3aa1ff)' }} />
        </TaskIcon>
        <TaskIcon>
            <span style={{ width: 22, height: 17, borderRadius: 3, background: '#f2c14e' }} />
        </TaskIcon>
        <TaskIcon active>
            <ShareXGlyph size={22} />
        </TaskIcon>
        <div style={{ position: 'absolute', right: 14, textAlign: 'right', fontSize: 11.5, lineHeight: '15px', color: '#e8e8e8' }}>
            14:32
            <br />
            13/12/2026
        </div>
    </div>
)

const TaskIcon: React.FC<{ children: React.ReactNode; active?: boolean }> = ({ children, active }) => (
    <div style={{ position: 'relative', width: 40, height: 40, borderRadius: 6, display: 'grid', placeItems: 'center', background: active ? '#ffffff14' : 'transparent' }}>
        {children}
        {active && <span style={{ position: 'absolute', bottom: 2, width: 16, height: 3, borderRadius: 2, background: '#62b6ff' }} />}
    </div>
)

/** A plain stand-in for the app icon (not ShareX's logo). */
const ShareXGlyph: React.FC<{ size: number }> = ({ size }) => (
    <svg viewBox="0 0 24 24" width={size} height={size}>
        <circle cx="12" cy="12" r="9.5" fill="none" stroke={X.accent} strokeWidth={3} />
        <circle cx="12" cy="12" r="3.2" fill={X.accent} />
    </svg>
)

/** Windows 11 dark title bar with the caption buttons. */
const TitleBar: React.FC<{ title: string; h?: number; bg?: string; icon?: boolean; onlyClose?: boolean }> = ({ title, h = 32, bg = '#202020', icon = true, onlyClose }) => (
    <div style={{ height: h, display: 'flex', alignItems: 'center', background: bg, fontSize: 12.5, color: '#e6e6e6' }}>
        {icon && (
            <span style={{ margin: '0 10px 0 12px', display: 'grid' }}>
                <ShareXGlyph size={16} />
            </span>
        )}
        <span style={{ marginLeft: icon ? 0 : 14 }}>{title}</span>
        <span style={{ marginLeft: 'auto', display: 'flex', height: '100%' }}>
            {(onlyClose ? ['✕'] : ['—', '▢', '✕']).map((g) => (
                <span key={g} style={{ width: 46, display: 'grid', placeItems: 'center', fontSize: g === '—' ? 11 : 12, color: '#ddd' }}>
                    {g}
                </span>
            ))}
        </span>
    </div>
)

// ---------- step 1: the site, then the browser's downloads ----------

const BROWSER = { x: 60, y: 36, w: 1160, h: 628 }
const L = siteLayout(BROWSER.w)
const PAGE_Y = BROWSER.y + BROWSER_TOP
const ACTION = { x: BROWSER.x + L.action.x, y: PAGE_Y + L.action.y }
const BUBBLE = { x: BROWSER.x + BROWSER.w - 360, y: PAGE_Y + 2 }
const BUBBLE_ROW = { x: BUBBLE.x + 120, y: BUBBLE.y + 66 }

const DownloadStep: React.FC = () => (
    <Camera
        shots={[
            { f: 0, x: BROWSER.x + L.panelX + 224, y: PAGE_Y + L.panelY + 200, z: 1.25 },
            { f: 14, x: BROWSER.x + L.panelX + 224, y: PAGE_Y + L.panelY + 200, z: 1.25 },
            { f: 30, x: ACTION.x + 60, y: ACTION.y - 40, z: 1.9 },
            { f: 42, x: ACTION.x + 60, y: ACTION.y - 40, z: 1.9 },
            { f: 60, x: BUBBLE.x + 150, y: BUBBLE.y + 70, z: 2 }
        ]}
    >
        <Desktop>
            <Browser x={BROWSER.x} y={BROWSER.y} w={BROWSER.w} h={BROWSER.h}>
                <SitePage w={BROWSER.w} h={BROWSER.h - BROWSER_TOP} tab="sharex" pressAt={34} />
            </Browser>
            <DownloadsBubble at={42} hoverAt={66} x={BUBBLE.x} y={BUBBLE.y} name="femboyz.cloud.sxcu" />
        </Desktop>
        <Cursor
            look="win"
            path={[
                { f: 0, x: ACTION.x + 150, y: ACTION.y + 90 },
                { f: 12, x: ACTION.x + 150, y: ACTION.y + 90 },
                { f: 30, x: ACTION.x, y: ACTION.y },
                { f: 46, x: ACTION.x, y: ACTION.y },
                { f: 66, x: BUBBLE_ROW.x, y: BUBBLE_ROW.y },
                { f: 100, x: BUBBLE_ROW.x, y: BUBBLE_ROW.y }
            ]}
            clicks={[34, 74]}
        />
    </Camera>
)

// ---------- step 2: "Custom uploader confirmation" ----------

const DLG = { x: 400, y: 250, w: 480 }

const ImportStep: React.FC = () => {
    const frame = useCurrentFrame()
    const pop = usePop(6, 16)
    const gone = tween(frame, 66, 72)
    const yes = { x: DLG.x + DLG.w - 14 - 80 * 3 - 16 + 40, y: DLG.y + 32 + 96 + 28 }
    return (
        <Camera
            shots={[
                { f: 0, x: 640, y: 340, z: 1.85 },
                { f: 90, x: 640, y: 340, z: 1.85 }
            ]}
        >
            <Desktop>
                <Browser x={BROWSER.x} y={BROWSER.y} w={BROWSER.w} h={BROWSER.h}>
                    <SitePage w={BROWSER.w} h={BROWSER.h - BROWSER_TOP} tab="sharex" />
                </Browser>
                {frame >= 6 && gone < 1 && (
                    <div
                        style={{
                            position: 'absolute',
                            left: DLG.x,
                            top: DLG.y,
                            width: DLG.w,
                            background: X.bg,
                            border: '1px solid #3a3a3a',
                            borderRadius: 8,
                            overflow: 'hidden',
                            boxShadow: '0 20px 60px #000c',
                            opacity: pop * (1 - gone),
                            transform: `scale(${0.96 + 0.04 * pop})`
                        }}
                    >
                        <TitleBar title="ShareX - Custom uploader confirmation" onlyClose />
                        <div style={{ display: 'flex', gap: 16, padding: '22px 22px 20px', height: 96, alignItems: 'center' }}>
                            <span style={{ flex: 'none', width: 48, height: 48, borderRadius: 8, background: X.panel, display: 'grid', placeItems: 'center' }}>
                                <svg viewBox="0 0 24 24" width={26} height={26} fill="none" stroke={X.accent} strokeWidth={2} strokeLinecap="round">
                                    <circle cx="12" cy="12" r="9.5" />
                                    <path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5v.6M12 16.8v.1" />
                                </svg>
                            </span>
                            <span style={{ fontSize: 14, lineHeight: '20px', color: X.text }}>Would you like to set "femboyz.cloud" as the active custom uploader for images/files?</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '12px 14px', background: X.toolbar, borderTop: `1px solid ${X.border}` }}>
                            {['Yes', 'No', 'Cancel'].map((b, i) => (
                                <span
                                    key={b}
                                    style={{
                                        width: 80,
                                        height: 32,
                                        display: 'grid',
                                        placeItems: 'center',
                                        fontSize: 13.5,
                                        borderRadius: 4,
                                        color: i === 0 ? '#111' : X.text,
                                        background: i === 0 ? `linear-gradient(135deg, ${X.accent}, #0899E6)` : X.control,
                                        border: `1px solid ${i === 0 ? X.accent : X.border}`,
                                        transform: i === 0 ? `scale(${1 - 0.06 * pressed(frame, 60)})` : undefined
                                    }}
                                >
                                    {b}
                                </span>
                            ))}
                        </div>
                    </div>
                )}
            </Desktop>
            <Cursor
                look="win"
                path={[
                    { f: 0, x: BUBBLE_ROW.x - 220, y: BUBBLE_ROW.y + 100 },
                    { f: 30, x: BUBBLE_ROW.x - 260, y: 320 },
                    { f: 52, x: yes.x, y: yes.y },
                    { f: 90, x: yes.x, y: yes.y }
                ]}
                clicks={[60]}
            />
        </Camera>
    )
}

// ---------- step 3: After capture tasks → Upload image to host ----------

const MAIN = { x: 190, y: 70, w: 900, h: 560 }
const NAV_W = 210
const NAV_ITEM = 30
type NavItem = { label: string; icon: string; sub?: boolean } | 'sep'
const NAV: NavItem[] = [
    { label: 'Capture', icon: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M9 12h6M12 9v6', sub: true },
    { label: 'Upload', icon: 'M12 16V5m-4.5 4.5L12 5l4.5 4.5M5 19h14', sub: true },
    { label: 'Workflows', icon: 'M5 6h14M5 12h14M5 18h9', sub: true },
    { label: 'Tools', icon: 'M14.5 5.5a4 4 0 0 0-5 5L4 16l4 4 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z', sub: true },
    'sep',
    { label: 'After capture tasks', icon: 'M4 7h3l2-2.5h6L17 7h3v12H4zM12 10.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', sub: true },
    { label: 'After upload tasks', icon: 'M7 18a4.5 4.5 0 0 1-.7-8.9A6 6 0 0 1 17.8 9 4.5 4.5 0 0 1 17 18zM12 16v-5m-2 2 2-2 2 2', sub: true },
    { label: 'Destinations', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', sub: true },
    { label: 'Application settings...', icon: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4' },
    { label: 'Task settings...', icon: 'M5 5h14v14H5zM9 9h6M9 12h6M9 15h4' },
    { label: 'Hotkey settings...', icon: 'M3 7h18v10H3zM6 10h1M9 10h1M12 10h1M15 10h1M18 10h0M7 14h10' },
    'sep',
    { label: 'Screenshots folder...', icon: 'M3 7h6l2 2h10v10H3z' },
    { label: 'History...', icon: 'M12 7v5l3 2M4 12a8 8 0 1 0 2.3-5.7M4 4v3h3' },
    { label: 'Image history...', icon: 'M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5' },
    'sep',
    { label: 'Debug', icon: 'M8 9h8v8a4 4 0 0 1-8 0zM9 6l1.5 2M15 6l-1.5 2M4 12h4M16 12h4', sub: true },
    { label: 'Donate...', icon: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z' },
    { label: 'About...', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5v.1' }
]

function navY(index: number) {
    let y = MAIN.y + 36 + 8
    for (let i = 0; i < index; i++) y += NAV[i] === 'sep' ? 9 : NAV_ITEM
    return y
}
const AFTER_CAPTURE_Y = navY(5) + NAV_ITEM / 2

const TASKS = [
    'Show quick task menu',
    'Show "After capture" window',
    'Beautify image',
    'Add image effects',
    'Open in image editor',
    'Open in photo editor',
    'Copy image to clipboard',
    'Pin to screen',
    'Print image',
    'Save image to file',
    'Save image to file as...',
    'Save thumbnail image to file',
    'Perform actions',
    'Copy file to clipboard',
    'Copy file path to clipboard',
    'Copy folder path to clipboard',
    'Show file in explorer',
    'Analyze image',
    'Scan QR code',
    'Recognize text (OCR)',
    'Show "Before upload" window',
    'Upload image to host',
    'Delete file locally'
]
/** Rough stand-ins for the menu's icons, by what the task does. */
function taskIcon(task: string) {
    if (task === 'Upload image to host') return 'M7 18a4.5 4.5 0 0 1-.7-8.9A6 6 0 0 1 17.8 9 4.5 4.5 0 0 1 17 18zM12 16v-5m-2 2 2-2 2 2'
    if (/clipboard/.test(task)) return 'M8 5h8v3H8zM6 6.5H5v14h14v-14h-1'
    if (/^Save/.test(task)) return 'M5 5h11l3 3v11H5zM8 5v5h7V5M8 19v-5h8v5'
    if (/window|menu/.test(task)) return 'M4 5h16v14H4zM4 9h16'
    if (/folder|explorer/.test(task)) return 'M3 7h6l2 2h10v10H3z'
    if (/Delete/.test(task)) return 'M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12'
    if (/Print image/.test(task)) return 'M7 9V4h10v5M6 17H4v-8h16v8h-2M7 14h10v6H7z'
    if (/Pin/.test(task)) return 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7'
    if (/QR/.test(task)) return 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2z'
    if (/OCR/.test(task)) return 'M5 6h14M12 6v13M4 4v4M20 4v4'
    if (/Analyze/.test(task)) return 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20'
    if (/actions/.test(task)) return 'M8 5v14l11-7z'
    return 'M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5'
}

const DEFAULT_ON = new Set(['Copy image to clipboard', 'Save image to file'])
// a popup this tall gets pushed up so it ends above the taskbar
const MENU = { x: MAIN.x + NAV_W - 6, y: 80, item: 25 }
const UPLOAD_Y = MENU.y + 4 + 21 * MENU.item + MENU.item / 2

const HOTKEYS: [string, string][] = [
    ['Ctrl + Print Screen', 'Capture region'],
    ['Print Screen', 'Capture entire screen'],
    ['Alt + Print Screen', 'Capture active window'],
    ['Shift + Print Screen', 'Start/Stop screen recording'],
    ['Ctrl + Shift + Print Screen', 'Start/Stop screen recording (GIF)']
]

const ShareXMain: React.FC<{ openAt: number; checkAt: number; closeAt: number }> = ({ openAt, checkAt, closeAt }) => {
    const frame = useCurrentFrame()
    const menuOpen = frame >= openAt && frame < closeAt
    const menuPop = tween(frame, openAt, openAt + 5)
    const checked = frame >= checkAt
    return (
        <>
            <div style={{ position: 'absolute', left: MAIN.x, top: MAIN.y, width: MAIN.w, height: MAIN.h, background: X.bg, border: `1px solid #3a3a3a`, borderRadius: 8, overflow: 'hidden', boxShadow: '0 24px 70px #000b' }}>
                <TitleBar title="ShareX 22.5" h={36} bg={X.toolbar} />
                <div style={{ position: 'absolute', left: 0, top: 36, bottom: 0, width: NAV_W, background: X.toolbar, borderRight: `1px solid ${X.border}`, padding: '8px 6px' }}>
                    {NAV.map((item, i) =>
                        item === 'sep' ? (
                            <div key={i} style={{ height: 9, display: 'flex', alignItems: 'center', padding: '0 8px' }}>
                                <span style={{ flex: 1, height: 1, background: X.sep }} />
                            </div>
                        ) : (
                            <div
                                key={i}
                                style={{
                                    height: NAV_ITEM,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 10,
                                    padding: '0 10px',
                                    borderRadius: 4,
                                    fontSize: 13,
                                    color: X.text,
                                    background: i === 5 && frame >= openAt - 8 && frame < closeAt ? X.hover : 'transparent'
                                }}
                            >
                                <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke={X.accent} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                                    <path d={item.icon} />
                                </svg>
                                {item.label}
                                {item.sub && <span style={{ marginLeft: 'auto', color: '#9a9a9a', fontSize: 11 }}>›</span>}
                            </div>
                        )
                    )}
                </div>
                <div style={{ position: 'absolute', left: NAV_W + 28 + (MAIN.w - NAV_W - 56 - 530) / 2, top: 36 + 70, width: 530, padding: '18px 16px 10px', background: X.panel, border: `1px solid ${X.border}`, borderRadius: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9 }}>
                        <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke={X.accent} strokeWidth={1.7} strokeLinecap="round">
                            <rect x="2.5" y="6" width="19" height="12" rx="2" />
                            <path d="M6 10h.01M9 10h.01M12 10h.01M15 10h.01M18 10h.01M8 14h8" />
                        </svg>
                        <span style={{ fontSize: 19, fontWeight: 600, color: X.text }}>ShareX hotkeys</span>
                    </div>
                    <div style={{ margin: '8px 8px 12px', textAlign: 'center', fontSize: 13, lineHeight: '18px', color: X.text }}>Use a hotkey to capture or upload. Your results will appear here as thumbnails.</div>
                    {HOTKEYS.map(([key, what]) => (
                        <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 6px', borderTop: `1px solid ${X.border}`, fontSize: 13, color: X.text }}>
                            <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke={X.accent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none', margin: '0 3px' }}>
                                <circle cx="12" cy="12" r="9" />
                                <path d="m8.5 12 2.5 2.5 4.5-5" />
                            </svg>
                            <span style={{ width: 215, fontFamily: cascadiaFamily, fontSize: 12.5 }}>{key}</span>
                            <span>{what}</span>
                        </div>
                    ))}
                </div>
            </div>
            {menuOpen && (
                <div
                    style={{
                        position: 'absolute',
                        left: MENU.x,
                        top: MENU.y,
                        width: 270,
                        padding: '4px 4px',
                        background: X.menu,
                        border: '1px solid #3d3d3d',
                        borderRadius: 6,
                        boxShadow: '0 12px 36px #000c',
                        zIndex: 10,
                        opacity: menuPop,
                        transform: `translateX(${(1 - menuPop) * -6}px)`
                    }}
                >
                    {TASKS.map((t) => {
                        const on = DEFAULT_ON.has(t) || (t === 'Upload image to host' && checked)
                        const isUpload = t === 'Upload image to host'
                        return (
                            <div
                                key={t}
                                style={{
                                    height: MENU.item,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    padding: '0 8px',
                                    borderRadius: 4,
                                    fontSize: 12.5,
                                    color: X.text,
                                    background: isUpload && frame >= checkAt - 12 ? X.hover : 'transparent'
                                }}
                            >
                                <span style={{ width: 16, color: X.accent, fontSize: 13, fontWeight: 700, textAlign: 'center' }}>{on ? '✓' : ''}</span>
                                <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke={isUpload ? X.accent : '#9a9a9a'} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                                    <path d={taskIcon(t)} />
                                </svg>
                                {t}
                            </div>
                        )
                    })}
                </div>
            )}
        </>
    )
}

const TasksStep: React.FC = () => {
    const pop = usePop(0, 18)
    const navX = MAIN.x + 80
    const uploadX = MENU.x + 110
    return (
        <Camera
            shots={[
                { f: 0, x: 585, y: 330, z: 1.32 },
                { f: 24, x: 585, y: 330, z: 1.32 },
                { f: 40, x: 470, y: 330, z: 1.6 },
                { f: 52, x: 470, y: 480, z: 1.75 },
                { f: 66, x: 470, y: 560, z: 1.9 },
                { f: 125, x: 470, y: 560, z: 1.9 }
            ]}
        >
            <Desktop>
                <div style={{ opacity: pop, transform: `translateY(${(1 - pop) * 10}px)` }}>
                    <ShareXMain openAt={32} checkAt={92} closeAt={110} />
                </div>
            </Desktop>
            <Cursor
                look="win"
                path={[
                    { f: 0, x: 760, y: 560 },
                    { f: 26, x: navX, y: AFTER_CAPTURE_Y },
                    { f: 40, x: navX, y: AFTER_CAPTURE_Y },
                    { f: 50, x: uploadX - 60, y: AFTER_CAPTURE_Y + 10 },
                    { f: 80, x: uploadX, y: UPLOAD_Y },
                    { f: 125, x: uploadX, y: UPLOAD_Y }
                ]}
                clicks={[30, 92]}
            />
        </Camera>
    )
}

// ---------- step 4: Ctrl + Print Screen, drag, toast ----------

const SEL = { x1: 420, y1: 190, x2: 880, y2: 520, from: 36, to: 64 }
const RELEASE = 68
const TOAST = { w: 320, h: 230 }

const CaptureWorld: React.FC = () => <CatPhoto x={240} y={90} w={800} h={520} dark="#202020" />

const ShotStep: React.FC = () => {
    const frame = useCurrentFrame()
    const overlay = frame >= 22 && frame < RELEASE
    const r = dragRect(frame, SEL)
    const toast = usePop(80, 18)
    const selW = SEL.x2 - SEL.x1
    const selH = SEL.y2 - SEL.y1
    const thumbScale = Math.min(TOAST.w / selW, TOAST.h / selH)
    const cursor = { x: SEL.x1 + r.w, y: SEL.y1 + r.h }
    const preDrag = frame < SEL.from
    const cx = preDrag ? SEL.x1 - 120 + 120 * tween(frame, 22, SEL.from - 4) : cursor.x
    const cy = preDrag ? SEL.y1 + 60 - 60 * tween(frame, 22, SEL.from - 4) : cursor.y
    return (
        <>
            <Camera
                shots={[
                    { f: 0, x: 640, y: 372, z: 0.78 },
                    { f: 76, x: 640, y: 372, z: 0.78 },
                    { f: 100, x: 1050, y: 520, z: 1.25 }
                ]}
            >
                <Desktop>
                    <CaptureWorld />
                </Desktop>
                {overlay && (
                    <>
                        {frame < SEL.from ? <div style={{ position: 'absolute', inset: 0, width: 1280, height: 720, background: 'rgba(0,0,0,0.2)' }} /> : <DimHole {...r} dim={0.2} />}
                        {frame >= SEL.from && (
                            <div style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, border: `1px solid ${X.accent}`, outline: '1px dashed #000', outlineOffset: -1 }} />
                        )}
                        <Magnifier x={cx} y={cy} />
                        {frame >= SEL.from && (
                            <div style={{ position: 'absolute', left: r.x + 4, top: r.y - 26, padding: '2px 7px', fontSize: 13, color: '#fff', background: '#000c', borderRadius: 3, fontFamily: cascadiaFamily }}>
                                {Math.round(r.w)} x {Math.round(r.h)}
                            </div>
                        )}
                    </>
                )}
                <Flash at={RELEASE} />
                {frame >= 80 && (
                    <div
                        style={{
                            position: 'absolute',
                            left: 1280 - 14 - 5 - TOAST.w,
                            top: 720 - 48 - 14 - 5 - TOAST.h,
                            width: TOAST.w,
                            height: TOAST.h,
                            borderRadius: 4,
                            overflow: 'hidden',
                            border: `1px solid ${X.accent}`,
                            background: '#111',
                            boxShadow: '0 0 15px #00000080',
                            opacity: toast,
                            transform: `translateY(${(1 - toast) * 20}px)`
                        }}
                    >
                        <div style={{ position: 'absolute', left: (TOAST.w - selW * thumbScale) / 2, top: (TOAST.h - selH * thumbScale) / 2, width: selW * thumbScale, height: selH * thumbScale, overflow: 'hidden' }}>
                            <div style={{ position: 'absolute', left: -SEL.x1 * thumbScale, top: -SEL.y1 * thumbScale, width: 1280, height: 720, transform: `scale(${thumbScale})`, transformOrigin: '0 0' }}>
                                <CaptureWorld />
                            </div>
                        </div>
                        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '7px 10px', fontSize: 13, color: '#f0f0f0', background: '#000b' }}>https://femboyz.cloud/7111HNKA</div>
                    </div>
                )}
            </Camera>
            <KeyCombo keys={['Ctrl', 'PrtSc']} at={4} pressAt={14} out={26} y={260} />
        </>
    )
}

/** ShareX's round magnifier with the pixel grid and the position under it. */
const Magnifier: React.FC<{ x: number; y: number }> = ({ x, y }) => (
    <>
        <div style={{ position: 'absolute', left: x - 30, top: y, width: 60, height: 1, background: '#ffffffaa' }} />
        <div style={{ position: 'absolute', left: x, top: y - 30, width: 1, height: 60, background: '#ffffffaa' }} />
        <div
            style={{
                position: 'absolute',
                left: x + 24,
                top: y + 24,
                width: 120,
                height: 120,
                borderRadius: '50%',
                overflow: 'hidden',
                border: '1px solid #fff',
                boxShadow: '0 0 0 1px #000',
                background: '#d9758a',
                backgroundImage: 'linear-gradient(#0002 1px, transparent 1px), linear-gradient(90deg, #0002 1px, transparent 1px)',
                backgroundSize: '8px 8px'
            }}
        >
            <span style={{ position: 'absolute', left: 56, top: 56, width: 8, height: 8, border: '1px solid #000' }} />
        </div>
        <div style={{ position: 'absolute', left: x + 34, top: y + 150, padding: '3px 8px', fontSize: 12, lineHeight: '16px', color: '#fff', background: '#000c', borderRadius: 3, fontFamily: cascadiaFamily }}>
            X: {Math.round(x)} Y: {Math.round(y)}
        </div>
    </>
)

// ---------- the video ----------

export const SHAREX_FRAMES = 450

export const ShareX: React.FC = () => {
    const steps: Step[] = [
        { label: 'Download', from: 0, to: 105 },
        { label: 'Import', from: 105, to: 195 },
        { label: 'Upload', from: 195, to: 320 },
        { label: 'Screenshot', from: 320, to: SHAREX_FRAMES }
    ]
    const cues: Cue[] = [
        { text: 'Download the ShareX config', from: 0, to: 48 },
        { text: 'Open the downloaded file', from: 48, to: 105 },
        { text: 'ShareX asks: click Yes', from: 105, to: 195 },
        { text: 'Open After capture tasks', from: 195, to: 250 },
        { text: 'Turn on Upload image to host', from: 250, to: 320 },
        { text: 'Press Ctrl + PrtSc, drag a box', from: 320, to: 400 },
        { text: 'The link is on your clipboard', from: 400, to: SHAREX_FRAMES }
    ]
    return (
        <Frame total={SHAREX_FRAMES}>
            <Stage>
                <Sequence durationInFrames={105}>
                    <DownloadStep />
                </Sequence>
                <Sequence from={105} durationInFrames={90}>
                    <ImportStep />
                </Sequence>
                <Sequence from={195} durationInFrames={125}>
                    <TasksStep />
                </Sequence>
                <Sequence from={320}>
                    <ShotStep />
                </Sequence>
            </Stage>
            <CueBar steps={steps} cues={cues} />
        </Frame>
    )
}
