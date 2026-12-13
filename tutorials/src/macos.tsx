// macOS: the Shortcuts app, dark, in the current rounded glass style. Steps and labels follow Apple's Shortcuts
// User Guide (click ＋, add Run Shell Script, ⓘ → Add Keyboard Shortcut, Settings → Advanced → Allow Running
// Scripts). No Apple artwork: icons are plain stand-ins. The capture is `screencapture -i`'s crosshair.
import React from 'react'
import { Sequence, useCurrentFrame } from 'remotion'
import { CatPhoto, Camera, CrossCursor, Cue, CueBar, Cursor, dragRect, fontFamily, Frame, KeyCombo, monoFamily, Pasted, pressed, Stage, Step, Sym, Toast, Typed, usePop } from './kit'
import { Browser, BROWSER_TOP, SitePage, siteLayout } from './site'

const M = {
    window: '#1e1e1e',
    sidebar: '#2a2a2c',
    inspector: '#252527',
    control: '#3a3a3c',
    text: '#f5f5f7',
    muted: '#98989d',
    blue: '#0a84ff',
    token: '#3d9bff',
    border: '#ffffff1a'
}

const MAC_CMD = `rm -f /tmp/shot.png; screencapture -i /tmp/shot.png && curl -sF file=@/tmp/shot.png https://femboyz.cloud/api/v2/direct | grep -o '"url":"[^"]*' | cut -d'"' -f4 | tr -d '\\n' | pbcopy`

// ---------- desktop ----------

const MenuBar: React.FC<{ app?: string }> = ({ app = 'Shortcuts' }) => (
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1280, height: 28, background: '#1c1c1ecc', borderBottom: '1px solid #ffffff10', display: 'flex', alignItems: 'center', gap: 20, padding: '0 16px', fontFamily, fontSize: 13.5, color: '#f2f2f2' }}>
        <span style={{ width: 14, height: 14, borderRadius: '50%', background: '#f2f2f2' }} />
        <b>{app}</b>
        {['File', 'Edit', 'View', 'Window', 'Help'].map((m) => (
            <span key={m}>{m}</span>
        ))}
        <span style={{ marginLeft: 'auto' }}>Sat 13 Dec 14:32</span>
    </div>
)

const MacDesktop: React.FC<{ children?: React.ReactNode; app?: string }> = ({ children, app }) => (
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1280, height: 720, overflow: 'hidden', fontFamily, color: M.text, background: 'linear-gradient(160deg, #0d2348 0%, #263a7a 40%, #6a3a8c 75%, #c0567a 100%)' }}>
        <div style={{ position: 'absolute', left: -200, top: 380, width: 1000, height: 600, borderRadius: '50%', background: 'radial-gradient(#5aa0ff55, transparent 65%)' }} />
        {children}
        <MenuBar app={app} />
    </div>
)

const Lights: React.FC<{ x: number; y: number }> = ({ x, y }) => (
    <div style={{ position: 'absolute', left: x, top: y, display: 'flex', gap: 8 }}>
        {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
            <span key={c} style={{ width: 13, height: 13, borderRadius: '50%', background: c }} />
        ))}
    </div>
)

// ---------- Shortcuts window ----------

const WIN = { x: 170, y: 64, w: 940, h: 600 }
const INSPECTOR_W = 320
const PLUS = { x: WIN.x + WIN.w - 92, y: WIN.y + 30 }
const INFO = { x: WIN.x + WIN.w - 60, y: WIN.y + 30 }
const SEARCH = { x: WIN.x + WIN.w - INSPECTOR_W + 160, y: WIN.y + 80 }
const RESULT = { x: WIN.x + WIN.w - INSPECTOR_W + 120, y: WIN.y + 162 }
const CARD = { x: WIN.x + 36, y: WIN.y + 86, w: WIN.w - INSPECTOR_W - 72 }
const CODE = { x: CARD.x + 200, y: CARD.y + 100 }
const KBD = { x: WIN.x + WIN.w - INSPECTOR_W + 160, y: WIN.y + 258 }

const Window: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div style={{ position: 'absolute', left: WIN.x, top: WIN.y, width: WIN.w, height: WIN.h, borderRadius: 18, overflow: 'hidden', background: M.window, border: `1px solid ${M.border}`, boxShadow: '0 30px 80px #000a' }}>{children}</div>
)

const TILES = [
    { name: 'Start Timer', c: ['#ff9f0a', '#ff7a00'], d: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' },
    { name: 'Take a Break', c: ['#30d158', '#1fa346'], d: 'M5 11h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 12h2a2 2 0 0 1 0 4h-2M8 4v3M12 4v3' },
    { name: 'Play Playlist', c: ['#ff375f', '#d61f47'], d: 'M9 18V6l10-2v12M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM19 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z' },
    { name: 'Morning Routine', c: ['#5e5ce6', '#4341c9'], d: 'M12 4v2M5 12H3M21 12h-2M6.3 6.3 5 5M17.7 6.3 19 5M8 16a4 4 0 1 1 8 0z' },
    { name: 'Text Last Image', c: ['#64d2ff', '#2aa6d8'], d: 'M4 5h16v11H9l-5 4z' },
    { name: 'Home ETA', c: ['#bf5af2', '#9a3ad0'], d: 'M4 11 12 4l8 7v9H4z' }
]

const Library: React.FC<{ plusAt: number }> = ({ plusAt }) => {
    const frame = useCurrentFrame()
    return (
        <>
            <div style={{ position: 'absolute', left: 8, top: 8, width: 220, bottom: 8, borderRadius: 13, background: M.sidebar, border: `1px solid ${M.border}` }}>
                <Lights x={14} y={14} />
                <div style={{ position: 'absolute', left: 10, right: 10, top: 48, fontSize: 13.5 }}>
                    <SideItem label="Gallery" d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z" />
                    <SideHead label="Shortcuts" />
                    <SideItem label="All Shortcuts" d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" selected />
                    <SideItem label="Share Sheet" d="M12 15V4m-4 4 4-4 4 4M6 11v9h12v-9" />
                    <SideItem label="Menu Bar" d="M4 6h16M4 12h16M4 18h10" />
                    <SideItem label="Quick Actions" d="M13 3 5 14h6l-1 7 8-11h-6z" />
                    <SideHead label="My Shortcuts" />
                    <SideItem label="Starter Shortcuts" d="M3 7h6l2 2h10v10H3z" />
                </div>
            </div>
            <div style={{ position: 'absolute', left: 252, top: 20, fontSize: 17, fontWeight: 700 }}>All Shortcuts</div>
            <Capsule x={WIN.w - 112} y={14} items={['M12 5v14M5 12h14', 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20']} hot={frame >= plusAt - 2 && frame < plusAt + 6 ? 0 : -1} />
            <div style={{ position: 'absolute', left: 248, top: 70, display: 'grid', gridTemplateColumns: 'repeat(3, 210px)', gap: 14 }}>
                {TILES.map((t) => (
                    <div key={t.name} style={{ position: 'relative', height: 104, borderRadius: 16, background: `linear-gradient(160deg, ${t.c[0]}, ${t.c[1]})`, padding: 14 }}>
                        <Sym d={t.d} size={24} color="#fff" w={2} />
                        <span style={{ position: 'absolute', right: 12, top: 8, color: '#fff', fontSize: 16, fontWeight: 800 }}>···</span>
                        <div style={{ position: 'absolute', left: 14, bottom: 12, fontSize: 14, fontWeight: 700, color: '#fff' }}>{t.name}</div>
                    </div>
                ))}
            </div>
        </>
    )
}

const SideHead: React.FC<{ label: string }> = ({ label }) => <div style={{ margin: '16px 8px 6px', fontSize: 11.5, fontWeight: 700, color: M.muted }}>{label}</div>

const SideItem: React.FC<{ label: string; d: string; selected?: boolean }> = ({ label, d, selected }) => (
    <div style={{ height: 30, display: 'flex', alignItems: 'center', gap: 9, padding: '0 8px', borderRadius: 8, background: selected ? '#ffffff1f' : 'transparent' }}>
        <Sym d={d} size={15} color={M.blue} />
        {label}
    </div>
)

/** A glass capsule of toolbar buttons; `hot` lights one up. */
const Capsule: React.FC<{ x: number; y: number; items: string[]; hot?: number; selected?: number }> = ({ x, y, items, hot = -1, selected = -1 }) => (
    <div style={{ position: 'absolute', left: x, top: y, height: 34, display: 'flex', alignItems: 'center', gap: 2, padding: '0 4px', borderRadius: 17, background: '#2c2c2ee6', border: `1px solid ${M.border}`, boxShadow: '0 2px 8px #0005' }}>
        {items.map((d, i) => (
            <span key={i} style={{ width: 30, height: 28, borderRadius: 14, display: 'grid', placeItems: 'center', background: i === hot ? '#ffffff30' : i === selected ? '#ffffff1c' : 'transparent', color: i === selected ? M.blue : M.text }}>
                <Sym d={d} size={16} w={2} />
            </span>
        ))}
    </div>
)

const ShellIcon: React.FC<{ size?: number }> = ({ size = 26 }) => (
    <span style={{ width: size, height: size, borderRadius: size * 0.24, background: 'linear-gradient(#5a5a5e, #3c3c40)', display: 'grid', placeItems: 'center', flex: 'none' }}>
        <Sym d="M6 8l4 4-4 4M12 16h6" size={size * 0.62} color="#fff" w={2.4} />
    </span>
)

const Token: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <span style={{ padding: '2px 7px', borderRadius: 6, background: '#0a84ff26', color: M.token, fontWeight: 600 }}>{children}</span>
)

/** The editor: canvas on the left, the inspector (action library or details) on the right. */
const Editor: React.FC<{
    searchAt?: number
    typeAt?: number
    addAt?: number
    codeClickAt?: number
    pasteAt?: number
    detailsAt?: number
    recordAt?: number
    keysAt?: number
}> = ({ searchAt = 1e9, typeAt = 1e9, addAt = 1e9, codeClickAt = 1e9, pasteAt = 1e9, detailsAt = 1e9, recordAt = 1e9, keysAt = 1e9 }) => {
    const frame = useCurrentFrame()
    const card = usePop(addAt, 16)
    const details = frame >= detailsAt
    const typing = frame >= typeAt
    const results = frame >= typeAt + 14
    return (
        <>
            <Lights x={20} y={22} />
            <span style={{ position: 'absolute', left: 92, top: 15, width: 28, height: 28, borderRadius: 7, background: 'linear-gradient(#5e5ce6, #4341c9)', display: 'grid', placeItems: 'center' }}>
                <Sym d="M13 3 5 14h6l-1 7 8-11h-6z" size={16} color="#fff" w={2} />
            </span>
            <div style={{ position: 'absolute', left: 130, top: 20, fontSize: 15, fontWeight: 700 }}>Untitled Shortcut</div>
            <span style={{ position: 'absolute', left: WIN.w - 164, top: 18, color: M.text }}>
                <Sym d="M7 5v14l11-7z" size={20} w={2} />
            </span>
            <Capsule x={WIN.w - 128} y={14} items={['M12 15V4m-4 4 4-4 4 4M6 11v9h12v-9', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5v.1', 'M4 5h16v14H4zM15 5v14']} selected={details ? 1 : 2} hot={frame >= detailsAt - 3 && frame < detailsAt + 5 ? 1 : -1} />
            <div style={{ position: 'absolute', left: 0, right: INSPECTOR_W, top: 60, height: 1, background: '#ffffff0d' }} />
            {frame < addAt ? (
                <div style={{ position: 'absolute', left: 36, top: 86, width: CARD.w, height: 120, borderRadius: 12, border: '1.5px dashed #ffffff26', display: 'grid', placeItems: 'center', fontSize: 14, color: M.muted }}>
                    Double-click an action on the right to add it
                </div>
            ) : (
                <div style={{ position: 'absolute', left: 36, top: 86, width: CARD.w, borderRadius: 12, background: '#2c2c2e', border: `1px solid ${M.border}`, padding: 14, opacity: card, transform: `translateY(${(1 - card) * 16}px)` }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14.5, fontWeight: 600 }}>
                        <ShellIcon />
                        Run Shell Script
                        <span style={{ marginLeft: 'auto', color: M.muted }}>⌄</span>
                    </div>
                    <div
                        style={{
                            marginTop: 12,
                            height: 118,
                            padding: '10px 12px',
                            borderRadius: 8,
                            background: '#19191b',
                            outline: frame >= codeClickAt ? `2.5px solid ${M.blue}99` : 'none',
                            fontFamily: monoFamily,
                            fontSize: 13,
                            lineHeight: 1.55,
                            color: '#e6e6e6',
                            overflowWrap: 'anywhere'
                        }}
                    >
                        {frame < pasteAt ? (
                            <span style={{ background: frame >= codeClickAt + 6 ? '#0a84ff55' : 'transparent' }}>echo "Hello World"</span>
                        ) : (
                            <Pasted text={MAC_CMD} at={pasteAt} glow="10, 132, 255" />
                        )}
                    </div>
                    <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: '8px 10px', alignItems: 'center', fontSize: 13, color: M.text }}>
                        Shell <Token>zsh</Token> Input <Token>Input</Token> Pass Input <Token>to stdin</Token>
                    </div>
                </div>
            )}
            {/* inspector */}
            <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: INSPECTOR_W, background: M.inspector, borderLeft: '1px solid #ffffff12' }}>
                {details ? (
                    <Details recordAt={recordAt} keysAt={keysAt} />
                ) : (
                    <>
                        <div style={{ position: 'absolute', left: 14, right: 14, top: 64, height: 32, borderRadius: 8, background: M.control, outline: frame >= searchAt ? `2.5px solid ${M.blue}99` : 'none', display: 'flex', alignItems: 'center', gap: 7, padding: '0 10px', fontSize: 13.5, color: typing ? M.text : M.muted }}>
                            <Sym d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20" size={15} color={M.muted} w={2.2} />
                            {typing ? <Typed text="Run Shell" at={typeAt} cps={16} caret={frame < addAt} caretColor={M.blue} /> : 'Search for apps and actions'}
                        </div>
                        {results ? (
                            <div style={{ position: 'absolute', left: 14, right: 14, top: 112 }}>
                                <div style={{ fontSize: 11.5, fontWeight: 700, color: M.muted, margin: '0 6px 6px' }}>Scripting</div>
                                {['Run Shell Script', 'Run AppleScript', 'Run JavaScript for Automation'].map((a, i) => (
                                    <div key={a} style={{ height: 40, display: 'flex', alignItems: 'center', gap: 10, padding: '0 8px', borderRadius: 8, fontSize: 13.5, background: i === 0 && frame >= addAt - 14 ? '#0a84ffcc' : 'transparent' }}>
                                        <ShellIcon size={24} />
                                        {a}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div style={{ position: 'absolute', left: 14, right: 14, top: 112 }}>
                                <div style={{ display: 'flex', padding: 2, borderRadius: 8, background: M.control, fontSize: 12.5, marginBottom: 10 }}>
                                    <span style={{ flex: 1, textAlign: 'center', padding: 4, borderRadius: 6, background: '#5a5a5e' }}>Categories</span>
                                    <span style={{ flex: 1, textAlign: 'center', padding: 4 }}>Apps</span>
                                </div>
                                {[
                                    ['Documents', '#0a84ff'],
                                    ['Location', '#30d158'],
                                    ['Media', '#ff375f'],
                                    ['Scripting', '#8e8e93'],
                                    ['Sharing', '#ff9f0a'],
                                    ['Web', '#64d2ff']
                                ].map(([c, col]) => (
                                    <div key={c} style={{ height: 36, display: 'flex', alignItems: 'center', gap: 10, padding: '0 8px', fontSize: 13.5 }}>
                                        <span style={{ width: 22, height: 22, borderRadius: '50%', background: col }} />
                                        {c}
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>
        </>
    )
}

const Check: React.FC<{ on?: boolean; label: string; indent?: boolean }> = ({ on, label, indent }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 26, marginLeft: indent ? 24 : 0, fontSize: 13.5 }}>
        <span style={{ width: 16, height: 16, borderRadius: 4, background: on ? M.blue : '#ffffff14', border: on ? 'none' : '1px solid #ffffff38', display: 'grid', placeItems: 'center' }}>
            {on && <Sym d="m5 12 4.5 4.5L19 7" size={13} color="#fff" w={3} />}
        </span>
        {label}
    </div>
)

const Details: React.FC<{ recordAt: number; keysAt: number }> = ({ recordAt, keysAt }) => {
    const frame = useCurrentFrame()
    const recording = frame >= recordAt
    const done = frame >= keysAt
    return (
        <div style={{ position: 'absolute', left: 16, right: 16, top: 64 }}>
            <div style={{ display: 'flex', padding: 2, borderRadius: 8, background: M.control, fontSize: 12.5, marginBottom: 18 }}>
                {['Details', 'Privacy', 'Setup'].map((t, i) => (
                    <span key={t} style={{ flex: 1, textAlign: 'center', padding: 4, borderRadius: 6, background: i === 0 ? '#5a5a5e' : 'transparent' }}>
                        {t}
                    </span>
                ))}
            </div>
            <Check label="Pin in Menu Bar" />
            <Check label="Use as Quick Action" />
            <Check label="Finder" indent />
            <Check label="Services Menu" indent />
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, fontSize: 13.5 }}>
                Run with:
                <span
                    style={{
                        flex: 1,
                        height: 30,
                        borderRadius: 7,
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: done ? 16 : 13.5,
                        fontWeight: done ? 600 : 500,
                        letterSpacing: done ? 2 : 0,
                        background: recording ? '#19191b' : M.control,
                        outline: recording && !done ? `2.5px solid ${M.blue}` : 'none',
                        color: recording && !done ? M.muted : M.text,
                        transform: `scale(${1 - 0.04 * pressed(frame, recordAt)})`
                    }}
                >
                    {done ? '⌃⇧2' : recording ? 'Type Shortcut' : 'Add Keyboard Shortcut'}
                </span>
            </div>
            <div style={{ marginTop: 14 }}>
                <Check label="Show in Share Sheet" />
                <Check label="Show on Apple Watch" />
            </div>
        </div>
    )
}

// ---------- steps ----------

const BROWSER = { x: 60, y: 48, w: 1160, h: 624 }
const L = siteLayout(BROWSER.w)
const PAGE_Y = BROWSER.y + BROWSER_TOP
const COPY = { x: BROWSER.x + L.action.x - 32, y: PAGE_Y + L.action.y - 3 }

const CopyStep: React.FC = () => (
    <Camera
        shots={[
            { f: 0, x: BROWSER.x + L.panelX + 224, y: PAGE_Y + L.panelY + 200, z: 1.25 },
            { f: 12, x: BROWSER.x + L.panelX + 224, y: PAGE_Y + L.panelY + 200, z: 1.25 },
            { f: 30, x: COPY.x + 140, y: COPY.y - 40, z: 1.9 }
        ]}
    >
        <MacDesktop app="Safari">
            <Browser x={BROWSER.x} y={BROWSER.y} w={BROWSER.w} h={BROWSER.h}>
                <SitePage w={BROWSER.w} h={BROWSER.h - BROWSER_TOP} tab="macos" pressAt={36} />
            </Browser>
        </MacDesktop>
        <Cursor
            path={[
                { f: 0, x: COPY.x + 180, y: COPY.y + 80 },
                { f: 10, x: COPY.x + 180, y: COPY.y + 80 },
                { f: 30, x: COPY.x, y: COPY.y },
                { f: 70, x: COPY.x, y: COPY.y }
            ]}
            clicks={[36]}
        />
    </Camera>
)

const S2 = { plus: 24, editor: 30, search: 56, type: 60, add: 100, code: 124, selectAll: 130, paste: 142 }

const ScriptStep: React.FC = () => {
    const frame = useCurrentFrame()
    return (
        <>
            <Camera
                shots={[
                    { f: 0, x: 640, y: 364, z: 1.0 },
                    { f: 14, x: 640, y: 364, z: 1.0 },
                    { f: 26, x: 760, y: 260, z: 1.3 },
                    { f: 44, x: 840, y: 250, z: 1.55 },
                    { f: 104, x: 840, y: 250, z: 1.55 },
                    { f: 122, x: 482, y: 252, z: 1.6 },
                    { f: 190, x: 482, y: 252, z: 1.6 }
                ]}
            >
                <MacDesktop>
                    <Window>{frame < S2.editor ? <Library plusAt={S2.plus} /> : <Editor searchAt={S2.search} typeAt={S2.type} addAt={S2.add} codeClickAt={S2.code} pasteAt={S2.paste} />}</Window>
                </MacDesktop>
                <Cursor
                    path={[
                        { f: 0, x: 900, y: 420 },
                        { f: 20, x: PLUS.x, y: PLUS.y },
                        { f: 34, x: PLUS.x, y: PLUS.y },
                        { f: 52, x: SEARCH.x, y: SEARCH.y },
                        { f: 76, x: SEARCH.x, y: SEARCH.y },
                        { f: 88, x: RESULT.x, y: RESULT.y },
                        { f: 104, x: RESULT.x, y: RESULT.y },
                        { f: 120, x: CODE.x, y: CODE.y },
                        { f: 190, x: CODE.x, y: CODE.y }
                    ]}
                    clicks={[S2.plus, S2.search, S2.add - 6, S2.add, S2.code]}
                />
            </Camera>
            <KeyCombo keys={['⌘', 'A']} at={S2.selectAll - 4} pressAt={S2.selectAll} out={S2.selectAll + 6} y={450} />
            <KeyCombo keys={['⌘', 'V']} at={S2.paste - 4} pressAt={S2.paste} out={S2.paste + 14} y={450} />
        </>
    )
}

const S3 = { info: 14, record: 40, keys: 56 }

const HotkeyStep: React.FC = () => (
    <>
        <Camera
            shots={[
                { f: 0, x: 482, y: 252, z: 1.6 },
                { f: 8, x: 900, y: 250, z: 1.5 },
                { f: 22, x: 950, y: 260, z: 1.75 },
                { f: 85, x: 950, y: 260, z: 1.75 }
            ]}
        >
            <MacDesktop>
                <Window>
                    <Editor addAt={-40} pasteAt={-40} detailsAt={S3.info} recordAt={S3.record} keysAt={S3.keys} />
                </Window>
            </MacDesktop>
            <Cursor
                path={[
                    { f: 0, x: CODE.x, y: CODE.y },
                    { f: 12, x: INFO.x, y: INFO.y },
                    { f: 20, x: INFO.x, y: INFO.y },
                    { f: 36, x: KBD.x, y: KBD.y },
                    { f: 85, x: KBD.x, y: KBD.y }
                ]}
                clicks={[S3.info, S3.record]}
            />
        </Camera>
        <KeyCombo keys={['⌃', '⇧', '2']} at={S3.keys - 8} pressAt={S3.keys} out={S3.keys + 16} y={450} />
    </>
)

// Shortcuts → Settings… (⌘,) → Advanced → Allow Running Scripts
const SET = { x: 410, y: 170, w: 460, h: 260 }
const S4 = { open: 14, advanced: 34, check: 56 }

const SettingsStep: React.FC = () => {
    const frame = useCurrentFrame()
    const pop = usePop(S4.open, 16)
    const advanced = frame >= S4.advanced
    const on = frame >= S4.check
    const advTab = { x: SET.x + SET.w / 2 + 36, y: SET.y + 46 }
    const box = { x: SET.x + 58, y: SET.y + 118 }
    return (
        <>
            <Camera
                shots={[
                    { f: 0, x: 640, y: 330, z: 1.25 },
                    { f: 16, x: 640, y: 300, z: 1.75 },
                    { f: 75, x: 640, y: 300, z: 1.75 }
                ]}
            >
                <MacDesktop>
                    <div style={{ filter: frame >= S4.open ? 'brightness(0.8)' : 'none' }}>
                        <Window>
                            <Editor addAt={-40} pasteAt={-40} detailsAt={-40} recordAt={-40} keysAt={-40} />
                        </Window>
                    </div>
                    {frame >= S4.open && (
                        <div
                            style={{
                                position: 'absolute',
                                left: SET.x,
                                top: SET.y,
                                width: SET.w,
                                height: SET.h,
                                borderRadius: 16,
                                background: '#262628',
                                border: `1px solid ${M.border}`,
                                boxShadow: '0 30px 80px #000c',
                                opacity: pop,
                                transform: `scale(${0.96 + 0.04 * pop})`
                            }}
                        >
                            <Lights x={16} y={14} />
                            <div style={{ position: 'absolute', left: 0, right: 0, top: 11, textAlign: 'center', fontSize: 13.5, fontWeight: 700 }}>{advanced ? 'Advanced' : 'General'}</div>
                            <div style={{ position: 'absolute', left: 0, right: 0, top: 36, display: 'flex', justifyContent: 'center', gap: 12 }}>
                                {[
                                    ['General', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8'],
                                    ['Advanced', 'M9 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM9 3v1.5M9 14.5V16M4.5 9.5H3M15 9.5h-1.5M16 13a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM16 10.5v1M16 18v1M12.5 15H13.5M19 15h1']
                                ].map(([t, d], i) => {
                                    const sel = advanced ? i === 1 : i === 0
                                    return (
                                        <div key={t} style={{ width: 72, height: 50, borderRadius: 9, display: 'grid', placeItems: 'center', alignContent: 'center', gap: 3, fontSize: 11.5, background: sel ? '#ffffff1c' : 'transparent', color: sel ? M.blue : M.text }}>
                                            <Sym d={d!} size={20} w={1.8} />
                                            {t}
                                        </div>
                                    )
                                })}
                            </div>
                            <div style={{ position: 'absolute', left: 0, right: 0, top: 96, height: 1, background: '#ffffff12' }} />
                            <div style={{ position: 'absolute', left: 50, top: 110 }}>
                                {advanced ? (
                                    <>
                                        <div style={{ transform: `scale(${1 + 0.04 * pressed(frame, S4.check)})`, transformOrigin: '8px 13px' }}>
                                            <Check on={on} label="Allow Running Scripts" />
                                        </div>
                                        <Check label="Allow Sharing Large Amounts of Data" />
                                        <Check label="Allow Deleting Without Confirmation" />
                                        <Check label="Allow Deleting Large Amounts of Data" />
                                    </>
                                ) : (
                                    <>
                                        <Check on label="iCloud Sync" />
                                        <Check label="Private Sharing" />
                                    </>
                                )}
                            </div>
                        </div>
                    )}
                </MacDesktop>
                <Cursor
                    path={[
                        { f: 0, x: KBD.x, y: KBD.y },
                        { f: 16, x: KBD.x - 140, y: KBD.y + 40 },
                        { f: 30, x: advTab.x, y: advTab.y },
                        { f: 40, x: advTab.x, y: advTab.y },
                        { f: 52, x: box.x, y: box.y },
                        { f: 75, x: box.x, y: box.y }
                    ]}
                    clicks={[S4.advanced, S4.check]}
                />
            </Camera>
            <KeyCombo keys={['⌘', ',']} at={2} pressAt={8} out={16} y={450} />
        </>
    )
}

const SEL = { x1: 420, y1: 190, x2: 880, y2: 520, from: 34, to: 62 }

const ShotStep: React.FC = () => {
    const frame = useCurrentFrame()
    const picking = frame >= 18 && frame < 66
    const r = dragRect(frame, SEL)
    const path = [
        { f: 0, x: 640, y: 600 },
        { f: 18, x: 640, y: 600 },
        { f: SEL.from - 2, x: SEL.x1, y: SEL.y1 },
        { f: SEL.from, x: SEL.x1, y: SEL.y1 },
        { f: SEL.to, x: SEL.x2, y: SEL.y2 },
        { f: 130, x: SEL.x2, y: SEL.y2 }
    ]
    return (
        <>
            <Camera shots={[{ f: 0, x: 640, y: 352, z: 0.78 }]}>
                <MacDesktop app="Preview">
                    <div style={{ position: 'absolute', left: 240, top: 70 }}>
                        <CatPhoto x={0} y={0} w={800} h={560} radius={14} titleBar={40} dark="#2a2a2c" />
                        <Lights x={16} y={14} />
                    </div>
                </MacDesktop>
                {picking && frame >= SEL.from && <div style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, background: '#ffffff26', border: '1px solid #ffffffb0' }} />}
                {picking ? <CrossCursor path={path} coords={frame < SEL.from} /> : frame < 18 && <Cursor path={path} size={30} />}
                {picking && frame >= SEL.from && (
                    <span style={{ position: 'absolute', left: r.x + r.w + 12, top: r.y + r.h + 8, fontFamily, fontSize: 12, lineHeight: '14px', fontWeight: 600, color: '#fff', textShadow: '0 0 2px #000, 0 0 2px #000' }}>
                        {Math.round(r.w)}
                        <br />
                        {Math.round(r.h)}
                    </span>
                )}
            </Camera>
            <KeyCombo keys={['⌃', '⇧', '2']} at={2} pressAt={12} out={24} y={260} />
            <Toast at={82} />
        </>
    )
}

// ---------- the video ----------

export const MACOS_FRAMES = 550

export const MacOS: React.FC = () => {
    const steps: Step[] = [
        { label: 'Copy', from: 0, to: 70 },
        { label: 'Add script', from: 70, to: 260 },
        { label: 'Hotkey', from: 260, to: 345 },
        { label: 'Allow scripts', from: 345, to: 420 },
        { label: 'Screenshot', from: 420, to: MACOS_FRAMES }
    ]
    const cues: Cue[] = [
        { text: 'Copy the command', from: 0, to: 70 },
        { text: 'Open Shortcuts, click ＋', from: 70, to: 120 },
        { text: 'Search Run Shell Script, add it', from: 120, to: 190 },
        { text: 'Replace its text with the command', from: 190, to: 260 },
        { text: 'Click ⓘ → Add Keyboard Shortcut', from: 260, to: 310 },
        { text: 'Press your keys, e.g. ⌃⇧2', from: 310, to: 345 },
        { text: 'Settings → Advanced', from: 345, to: 395 },
        { text: 'Turn on Allow Running Scripts', from: 395, to: 420 },
        { text: 'Press ⌃⇧2, drag a box', from: 420, to: 500 },
        { text: 'The link is on your clipboard', from: 500, to: MACOS_FRAMES }
    ]
    return (
        <Frame total={MACOS_FRAMES}>
            <Stage>
                <Sequence durationInFrames={70}>
                    <CopyStep />
                </Sequence>
                <Sequence from={70} durationInFrames={190}>
                    <ScriptStep />
                </Sequence>
                <Sequence from={260} durationInFrames={85}>
                    <HotkeyStep />
                </Sequence>
                <Sequence from={345} durationInFrames={75}>
                    <SettingsStep />
                </Sequence>
                <Sequence from={420}>
                    <ShotStep />
                </Sequence>
            </Stage>
            <CueBar steps={steps} cues={cues} />
        </Frame>
    )
}
