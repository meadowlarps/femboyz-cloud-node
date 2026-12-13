// iPhone: the Shortcuts app, dark. Actions and their fields follow Apple's Shortcuts User Guide (Get Contents of
// URL → Show More → Method POST → Request Body Form, Get Dictionary Value, Copy to Clipboard). Icons are plain
// stand-ins. Everything on the phone is drawn in points (390 × 844) inside the screen, `ph()` maps to the world.
import React from 'react'
import { useCurrentFrame } from 'remotion'
import { Camera, Caret, Cue, CueBar, fontFamily, Frame, Pasted, Stage, Step, Sym, Toast, tween, Typed, usePop } from './kit'
import { MobileSitePage } from './site'

const P = { x: 445, y: 40 } // the screen's top left in the world
const SW = 390
const SH = 844
const ph = (x: number, y: number) => ({ x: P.x + x, y: P.y + y })

const I = {
    card: '#1c1c1e',
    raised: '#2c2c2e',
    sep: '#38383a',
    muted: '#8e8e93',
    blue: '#0a84ff',
    link: '#4aa3ff',
    green: '#30d158',
    glass: '#2c2c2ee8',
    glassEdge: '#ffffff1c'
}

const URL = 'https://femboyz.cloud/api/v2/direct'

// ---------- timeline (absolute frames) ----------

const T = {
    copy: 36,
    library: 70,
    plus: 84,
    editor: 88,
    card1: 164,
    card2: 240,
    urlTap: 258,
    paste: 274,
    more: 290,
    method: 310,
    post: 324,
    body: 340,
    form: 354,
    addField: 370,
    file: 384,
    keyTap: 398,
    keyType: 410,
    valueTap: 428,
    shot: 446,
    card3: 522,
    key2: 532,
    key2Type: 546,
    key2Done: 560,
    card4: 616,
    run: 640,
    alert: 656,
    always: 680,
    done: 700
}
export const IPHONE_FRAMES = 780

type Result = { name: string; color: string; d: string }
const ICON = {
    screenshot: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3',
    download: 'M12 4v11m-4-4 4 4 4-4M5 20h14',
    dict: 'M5 5h14v14H5zM9 9h6M9 12h6M9 15h4',
    clipboard: 'M9 4h6v3H9zM7 5.5H6v14.5h12V5.5h-1',
    globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    folder: 'M3 7h6l2 2h10v10H3z',
    photos: 'M12 4a3 3 0 0 1 0 6 3 3 0 0 1 0-6zM4 14a8 8 0 0 0 16 0'
}
const R = {
    screenshot: { name: 'Take Screenshot', color: '#0a84ff', d: ICON.screenshot },
    url: { name: 'Get Contents of URL', color: '#30d158', d: ICON.download },
    dict: { name: 'Get Dictionary Value', color: '#8e8e93', d: ICON.dict },
    clipboard: { name: 'Copy to Clipboard', color: '#ff9f0a', d: ICON.clipboard }
}

/** The action search sheet: tapped open, typed into, one result picked. */
const SEARCHES: { tap: number; type: number; text: string; pick: number; results: Result[] }[] = [
    { tap: 120, type: 134, text: 'Screenshot', pick: 156, results: [R.screenshot, { name: 'Get Latest Screenshots', color: '#ff9f0a', d: ICON.photos }] },
    {
        tap: 196,
        type: 210,
        text: 'Get Contents',
        pick: 232,
        results: [R.url, { name: 'Get Contents of Web Page', color: '#64d2ff', d: ICON.globe }, { name: 'Get Contents of Folder', color: '#0a84ff', d: ICON.folder }]
    },
    {
        tap: 478,
        type: 492,
        text: 'Dictionary',
        pick: 514,
        results: [R.dict, { name: 'Get Dictionary from Input', color: '#8e8e93', d: ICON.dict }, { name: 'Set Dictionary Value', color: '#8e8e93', d: ICON.dict }]
    },
    { tap: 574, type: 588, text: 'Clipboard', pick: 608, results: [R.clipboard, { name: 'Get Clipboard', color: '#ff9f0a', d: ICON.clipboard }] }
]
const sheetOpen = (frame: number, s: (typeof SEARCHES)[number]) => tween(frame, s.tap + 2, s.tap + 12) * (1 - tween(frame, s.pick + 2, s.pick + 12))

// ---------- layout (phone points) ----------

const BOTTOM = { search: { x: 164, y: 796 }, play: { x: 348, y: 796 } }
const SHEET_TOP = 286
const RESULT_Y = (i: number) => SHEET_TOP + 92 + 56 * i
const KB_H = 291
const CARD = { x: 16, w: 358, y1: 112, y2: 178 }
const ROW = 44
const URL_TOKEN = { x: 215, y: 206 }
const PASTE_BTN = { x: 208, y: 162 }
const CHEVRON = { x: 349, y: 206 }
const R2 = (i: number) => CARD.y2 + 86 + ROW * i + ROW / 2 // centre of card 2's i-th row once the URL is in
const METHOD_MENU = { x: 180, y: R2(0) + 22 }
const BODY_MENU = { x: 180, y: R2(2) + 22 }
const ADD_MENU = { x: 32, y: R2(3) + 22 }
const MENU_ROW = (m: { y: number }, i: number) => m.y + 6 + 40 * i + 20
const KEY_FIELD = { x: 100, y: R2(3) }
const VALUE_FIELD = { x: 290, y: R2(3) }
const VAR_CHIP = { x: 92, y: 796 }
const CARD3_Y = CARD.y2 + 86 + ROW * 5 + 10
const KEY2 = { x: 197, y: CARD3_Y + 28 }
const ALERT = { x: 50, y: 290, w: 290 }
const ALWAYS = { x: 195, y: ALERT.y + 110 + 56 + 24 }

const TAPS: { f: number; x: number; y: number }[] = [
    { f: T.copy, x: 83, y: 448 },
    { f: T.plus, x: 352, y: 80 },
    ...SEARCHES.flatMap((s) => [
        { f: s.tap, ...BOTTOM.search },
        { f: s.pick, x: 150, y: RESULT_Y(0) }
    ]),
    { f: T.urlTap, ...URL_TOKEN },
    { f: T.paste, ...PASTE_BTN },
    { f: T.more, ...CHEVRON },
    { f: T.method, x: 340, y: R2(0) },
    { f: T.post, x: 270, y: MENU_ROW(METHOD_MENU, 1) },
    { f: T.body, x: 340, y: R2(2) },
    { f: T.form, x: 270, y: MENU_ROW(BODY_MENU, 1) },
    { f: T.addField, x: 110, y: R2(3) },
    { f: T.file, x: 122, y: MENU_ROW(ADD_MENU, 1) },
    { f: T.keyTap, ...KEY_FIELD },
    { f: T.valueTap, ...VALUE_FIELD },
    { f: T.shot, ...VAR_CHIP },
    { f: T.key2, ...KEY2 },
    { f: T.run, ...BOTTOM.play },
    { f: T.always, ...ALWAYS }
]

// ---------- pieces ----------

/** Touches shown the way screen recordings show them: a soft dot that presses in. */
const Touches: React.FC = () => {
    const frame = useCurrentFrame()
    return (
        <>
            {TAPS.map((t, i) => {
                const d = frame - t.f
                if (d < -7 || d > 12) return null
                const o = d < 0 ? tween(frame, t.f - 7, t.f - 1) : 1 - tween(frame, t.f + 3, t.f + 12)
                const s = 1 - 0.22 * tween(frame, t.f - 1, t.f + 2) * (1 - tween(frame, t.f + 3, t.f + 8))
                const { x, y } = ph(t.x, t.y)
                return (
                    <div
                        key={i}
                        style={{
                            position: 'absolute',
                            left: x - 23,
                            top: y - 23,
                            width: 46,
                            height: 46,
                            borderRadius: '50%',
                            background: '#ffffff4d',
                            border: '2px solid #ffffffd0',
                            boxShadow: '0 0 0 1px #0005, 0 4px 12px #0006',
                            opacity: o,
                            transform: `scale(${s})`
                        }}
                    />
                )
            })}
        </>
    )
}

const ActionIcon: React.FC<{ r: { color: string; d: string }; size?: number }> = ({ r, size = 30 }) => (
    <span style={{ width: size, height: size, borderRadius: size * 0.24, background: r.color, display: 'grid', placeItems: 'center', flex: 'none' }}>
        <Sym d={r.d} size={size * 0.62} color="#fff" w={2.2} />
    </span>
)

const Glass: React.FC<{ x: number; y: number; w: number; h?: number; children: React.ReactNode; hot?: boolean }> = ({ x, y, w, h = 44, children, hot }) => (
    <div
        style={{
            position: 'absolute',
            left: x,
            top: y,
            width: w,
            height: h,
            borderRadius: h / 2,
            background: hot ? '#4a4a4e' : I.glass,
            border: `1px solid ${I.glassEdge}`,
            boxShadow: '0 4px 14px #0007',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            fontSize: 16,
            fontWeight: 600
        }}
    >
        {children}
    </div>
)

const StatusBar: React.FC = () => (
    <>
        <div
            style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: SW,
                height: 54,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '6px 30px 0 52px',
                boxSizing: 'border-box',
                fontSize: 17,
                fontWeight: 600
            }}
        >
            <span>14:32</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <svg width={18} height={12} viewBox="0 0 18 12">
                    {[0, 1, 2, 3].map((i) => (
                        <rect key={i} x={i * 5} y={9 - i * 3} width={3.4} height={3 + i * 3} rx={1} fill="#fff" />
                    ))}
                </svg>
                <Sym d="M2 9a14 14 0 0 1 20 0M5.5 12.5a9 9 0 0 1 13 0M9 16a4 4 0 0 1 6 0M12 19.5v.1" size={17} color="#fff" w={2.4} />
                <span style={{ width: 26, height: 12, borderRadius: 4, border: '1.5px solid #ffffff90', padding: 1.5, boxSizing: 'border-box' }}>
                    <span style={{ display: 'block', width: '78%', height: '100%', borderRadius: 2, background: '#fff' }} />
                </span>
            </span>
        </div>
        <div style={{ position: 'absolute', left: 133, top: 11, width: 124, height: 36, borderRadius: 18, background: '#000' }} />
    </>
)

const HomeBar: React.FC = () => <div style={{ position: 'absolute', left: 128, top: 832, width: 134, height: 5, borderRadius: 3, background: '#fff' }} />

const Phone: React.FC<{ children: React.ReactNode; bg: string }> = ({ children, bg }) => (
    <div
        style={{
            position: 'absolute',
            left: P.x - 13,
            top: P.y - 13,
            width: SW + 26,
            height: SH + 26,
            borderRadius: 68,
            background: '#121214',
            boxShadow: '0 0 0 2px #55555a, 0 0 0 5px #1d1d20, 0 40px 100px #000d'
        }}
    >
        {[
            { left: -7, top: 170, height: 34 },
            { left: -7, top: 230, height: 62 },
            { left: -7, top: 306, height: 62 },
            { left: SW + 28, top: 250, height: 96 }
        ].map((b, i) => (
            <span key={i} style={{ position: 'absolute', width: 5, borderRadius: 3, background: '#3a3a3e', ...b }} />
        ))}
        <div style={{ position: 'absolute', left: 13, top: 13, width: SW, height: SH, borderRadius: 56, overflow: 'hidden', background: bg, fontFamily, color: '#fff' }}>{children}</div>
    </div>
)

// ---------- screens ----------

const Safari: React.FC = () => (
    <>
        <div style={{ position: 'absolute', left: 0, top: 54, width: SW, height: SH - 54, overflow: 'hidden' }}>
            <MobileSitePage tab="iphone" pressAt={T.copy} />
        </div>
        <Glass x={16} y={770} w={SW - 32} h={52}>
            <span style={{ position: 'absolute', left: 18, color: '#fff' }}>
                <Sym d="M15 5l-7 7 7 7" size={20} w={2.4} />
            </span>
            <Sym d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z" size={13} color="#fff" w={2.4} />
            <span style={{ fontWeight: 500 }}>femboyz.cloud</span>
            <span style={{ position: 'absolute', right: 18, fontSize: 20, fontWeight: 800, letterSpacing: 1 }}>···</span>
        </Glass>
        <HomeBar />
    </>
)

const TILES = [
    { name: 'Start Timer', c: ['#ff9f0a', '#ff7a00'], d: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' },
    { name: 'Take a Break', c: ['#30d158', '#1fa346'], d: 'M5 11h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 12h2a2 2 0 0 1 0 4h-2M8 4v3M12 4v3' },
    { name: 'Play Playlist', c: ['#ff375f', '#d61f47'], d: 'M9 18V6l10-2v12M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM19 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z' },
    { name: 'Morning Routine', c: ['#5e5ce6', '#4341c9'], d: 'M12 4v2M5 12H3M21 12h-2M6.3 6.3 5 5M17.7 6.3 19 5M8 16a4 4 0 1 1 8 0z' },
    { name: 'Text Last Image', c: ['#64d2ff', '#2aa6d8'], d: 'M4 5h16v11H9l-5 4z' },
    { name: 'Home ETA', c: ['#bf5af2', '#9a3ad0'], d: 'M4 11 12 4l8 7v9H4z' }
]

const Library: React.FC = () => {
    const frame = useCurrentFrame()
    return (
        <>
            <Glass x={16} y={58} w={44}>
                <Sym d="M4 5h16v14H4zM10 5v14" size={20} />
            </Glass>
            <Glass x={330} y={58} w={44} hot={frame >= T.plus - 1 && frame < T.plus + 6}>
                <Sym d="M12 5v14M5 12h14" size={22} w={2.2} />
            </Glass>
            <div style={{ position: 'absolute', left: 18, top: 112, fontSize: 34, fontWeight: 800 }}>Shortcuts</div>
            <div style={{ position: 'absolute', left: 16, top: 170, display: 'grid', gridTemplateColumns: 'repeat(2, 173px)', gap: 12 }}>
                {TILES.map((t) => (
                    <div
                        key={t.name}
                        style={{ position: 'relative', height: 108, borderRadius: 18, background: `linear-gradient(160deg, ${t.c[0]}, ${t.c[1]})`, padding: 14, boxSizing: 'border-box' }}
                    >
                        <Sym d={t.d} size={26} color="#fff" w={2} />
                        <span style={{ position: 'absolute', right: 12, top: 6, fontSize: 18, fontWeight: 800 }}>···</span>
                        <div style={{ position: 'absolute', left: 14, bottom: 12, fontSize: 15, fontWeight: 700 }}>{t.name}</div>
                    </div>
                ))}
            </div>
            <Glass x={16} y={766} w={292} h={60}>
                {[
                    ['Shortcuts', 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'],
                    ['Automation', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2'],
                    ['Gallery', 'M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z']
                ].map(([label, d], i) => (
                    <span
                        key={label}
                        style={{
                            width: 92,
                            height: 52,
                            borderRadius: 26,
                            display: 'grid',
                            placeItems: 'center',
                            alignContent: 'center',
                            gap: 2,
                            fontSize: 10.5,
                            fontWeight: 600,
                            color: i === 0 ? I.blue : '#fff',
                            background: i === 0 ? '#ffffff14' : 'transparent'
                        }}
                    >
                        <Sym d={d!} size={20} w={2} />
                        {label}
                    </span>
                ))}
            </Glass>
            <Glass x={318} y={766} w={60} h={60}>
                <Sym d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20" size={22} w={2.2} />
            </Glass>
            <HomeBar />
        </>
    )
}

// tokens inside action cards
const Param: React.FC<{ children: React.ReactNode }> = ({ children }) => <span style={{ padding: '1px 6px', borderRadius: 7, background: '#0a84ff30', color: I.link }}>{children}</span>
const Value: React.FC<{ children: React.ReactNode }> = ({ children }) => <span style={{ color: I.link }}>{children}</span>
const Var: React.FC<{ r: { color: string; d: string }; children: React.ReactNode }> = ({ r, children }) => (
    <span
        style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '1px 7px 1px 4px',
            borderRadius: 7,
            background: '#0a84ff30',
            color: I.link,
            whiteSpace: 'nowrap',
            verticalAlign: 'top'
        }}
    >
        <ActionIcon r={r} size={17} />
        {children}
    </span>
)
const Editing: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
    <span style={{ padding: '1px 6px', borderRadius: 7, outline: `2px solid ${I.blue}`, color: '#fff' }}>
        {children}
        <Caret color={I.blue} />
    </span>
)

const Card: React.FC<{ y: number; h: number; at: number; r: { color: string; d: string }; chevron?: 'right' | 'down'; children: React.ReactNode; rows?: React.ReactNode }> = ({
    y,
    h,
    at,
    r,
    chevron,
    children,
    rows
}) => {
    const frame = useCurrentFrame()
    const pop = usePop(at, 16)
    if (frame < at) return null
    return (
        <div
            style={{
                position: 'absolute',
                left: CARD.x,
                top: y,
                width: CARD.w,
                height: h,
                borderRadius: 16,
                background: I.card,
                overflow: 'hidden',
                opacity: pop,
                transform: `translateY(${(1 - pop) * 24}px) scale(${0.97 + 0.03 * pop})`
            }}
        >
            <div style={{ position: 'absolute', left: 14, top: 13 }}>
                <ActionIcon r={r} />
            </div>
            <div style={{ position: 'absolute', left: 54, top: 15, width: 290, fontSize: 17, lineHeight: '26px', overflowWrap: 'anywhere' }}>{children}</div>
            {chevron && (
                <span style={{ position: 'absolute', right: 14, top: 17, width: 22, height: 22, borderRadius: '50%', background: '#3a3a3c', display: 'grid', placeItems: 'center', color: '#c7c7cc' }}>
                    <Sym d={chevron === 'right' ? 'M10 7l5 5-5 5' : 'M7 10l5 5 5-5'} size={14} w={2.6} />
                </span>
            )}
            {rows}
        </div>
    )
}

const Row: React.FC<{ h: number; label: React.ReactNode; right?: React.ReactNode; hot?: boolean }> = ({ h, label, right, hot }) =>
    h <= 0 ? null : (
        <div style={{ height: h, overflow: 'hidden', borderTop: `1px solid ${I.sep}`, background: hot ? '#2c2c2e' : 'transparent', boxSizing: 'border-box' }}>
            <div style={{ height: ROW - 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 16px', fontSize: 16 }}>
                {label}
                {right}
            </div>
        </div>
    )

const Menu: React.FC<{ x: number; y: number; at: number; until: number; items: string[]; checked: number; pick: number }> = ({ x, y, at, until, items, checked, pick }) => {
    const frame = useCurrentFrame()
    if (frame < at || frame >= until + 6) return null
    const show = tween(frame, at, at + 6) * (1 - tween(frame, until, until + 6))
    return (
        <div
            style={{
                position: 'absolute',
                left: x,
                top: y,
                width: 180,
                padding: '6px 0',
                borderRadius: 18,
                background: '#3a3a3cf4',
                border: `1px solid ${I.glassEdge}`,
                boxShadow: '0 16px 40px #000c',
                opacity: show,
                transform: `scale(${0.85 + 0.15 * show})`,
                transformOrigin: '70% 0'
            }}
        >
            {items.map((it, i) => (
                <div
                    key={it}
                    style={{ height: 40, display: 'flex', alignItems: 'center', gap: 8, padding: '0 14px', fontSize: 16, background: i === pick && frame >= until - 2 ? '#ffffff26' : 'transparent' }}
                >
                    <span style={{ width: 16, color: '#fff' }}>{i === checked && <Sym d="m5 12 4.5 4.5L19 7" size={15} w={2.6} />}</span>
                    {it}
                </div>
            ))}
        </div>
    )
}

const KEYS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

const Keyboard: React.FC<{ open: number; action: string }> = ({ open, action }) => {
    if (open <= 0) return null
    const key = (label: React.ReactNode, w: number, dark?: boolean, k?: string) => (
        <span
            key={k}
            style={{ width: w, height: 44, borderRadius: 8, background: dark ? '#3c3c3f' : '#68686c', display: 'grid', placeItems: 'center', fontSize: dark ? 15 : 22, boxShadow: '0 1px 0 #000a' }}
        >
            {label}
        </span>
    )
    return (
        <div
            style={{
                position: 'absolute',
                left: 0,
                top: SH - KB_H * open,
                width: SW,
                height: KB_H,
                background: '#28282aF4',
                padding: '10px 4px 0',
                boxSizing: 'border-box',
                display: 'grid',
                alignContent: 'start',
                gap: 10
            }}
        >
            {KEYS.map((row, r) => (
                <div key={row} style={{ display: 'flex', justifyContent: 'center', gap: 6 }}>
                    {r === 2 && key('⇧', 44, true, 'shift')}
                    {r === 2 && <span style={{ width: 6 }} />}
                    {[...row].map((c) => key(c, 32, false, c))}
                    {r === 2 && <span style={{ width: 6 }} />}
                    {r === 2 && key('⌫', 44, true, 'del')}
                </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6 }}>
                {key('123', 88, true)}
                {key('space', 182, false)}
                {key(action, 88, true)}
            </div>
        </div>
    )
}

const Sheet: React.FC = () => {
    const frame = useCurrentFrame()
    const s = SEARCHES.find((x) => frame >= x.tap && frame < x.pick + 12)
    if (!s) return null
    const open = sheetOpen(frame, s)
    const results = frame >= s.type + 8
    return (
        <>
            <div style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${0.4 * open})` }} />
            <div
                style={{
                    position: 'absolute',
                    left: 0,
                    top: SHEET_TOP + (SH - SHEET_TOP) * (1 - open),
                    width: SW,
                    height: SH - SHEET_TOP,
                    borderRadius: '30px 30px 0 0',
                    background: '#1c1c1e',
                    boxShadow: '0 -10px 30px #0008'
                }}
            >
                <span style={{ position: 'absolute', left: 177, top: 7, width: 36, height: 5, borderRadius: 3, background: '#5a5a5e' }} />
                <div
                    style={{
                        position: 'absolute',
                        left: 16,
                        top: 22,
                        width: SW - 32,
                        height: 42,
                        borderRadius: 21,
                        background: I.raised,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '0 14px',
                        boxSizing: 'border-box',
                        fontSize: 17,
                        color: frame >= s.type ? '#fff' : I.muted
                    }}
                >
                    <Sym d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20" size={18} color={I.muted} w={2.2} />
                    {frame >= s.type ? <Typed text={s.text} at={s.type} cps={20} caret={frame < s.pick} caretColor={I.blue} /> : 'Search for apps and actions'}
                </div>
                {results && (
                    <div style={{ position: 'absolute', left: 16, right: 16, top: 78 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: I.muted, margin: '0 4px 4px', height: 14 }}>Actions</div>
                        {s.results.map((r, i) => (
                            <div
                                key={r.name}
                                style={{
                                    height: 56,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 12,
                                    padding: '0 10px',
                                    borderRadius: 12,
                                    fontSize: 17,
                                    background: i === 0 && frame >= s.pick - 2 ? '#3a3a3c' : 'transparent'
                                }}
                            >
                                <ActionIcon r={r} />
                                {r.name}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </>
    )
}

const Editor: React.FC = () => {
    const frame = useCurrentFrame()
    const slide = tween(frame, T.editor, T.editor + 12)
    const grow = (at: number) => ROW * tween(frame, at, at + 8)
    const pasted = frame >= T.paste
    const header2 = 56 + 30 * tween(frame, T.paste, T.paste + 6)
    const rowsH = frame >= T.more ? grow(T.more) * 2 + grow(T.post) + grow(T.file) + grow(T.form) : 0
    const typingKey = frame >= T.keyTap && frame < T.valueTap
    const pickingValue = frame >= T.valueTap && frame < T.shot
    const kb = Math.max(
        ...SEARCHES.map((s) => sheetOpen(frame, s)),
        tween(frame, T.keyTap + 2, T.keyTap + 12) * (1 - tween(frame, T.valueTap, T.valueTap + 10)),
        tween(frame, T.key2 + 2, T.key2 + 12) * (1 - tween(frame, T.key2Done, T.key2Done + 10))
    )
    const varBar = tween(frame, T.valueTap + 4, T.valueTap + 12) * (1 - tween(frame, T.shot + 2, T.shot + 10))
    const running = frame >= T.run && frame < T.done
    // the editor scrolls card 3 above the keyboard while its key is typed
    const scroll = 130 * tween(frame, T.key2 + 8, T.key2 + 18) * (1 - tween(frame, T.key2Done, T.key2Done + 10))
    const card3Key =
        frame < T.key2 ? <Param>Key</Param> : frame < T.key2Done ? <Editing>{frame >= T.key2Type && <Typed text="url" at={T.key2Type} cps={14} caret={false} />}</Editing> : <Value>url</Value>
    return (
        <div style={{ position: 'absolute', inset: 0, background: '#000', transform: `translateY(${(1 - slide) * SH}px)`, borderRadius: slide < 1 ? 40 : 0 }}>
            {/* nav */}
            <Glass x={16} y={58} w={44}>
                <Sym d="M15 5l-7 7 7 7" size={20} w={2.4} />
            </Glass>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 68, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, fontSize: 17, fontWeight: 700 }}>
                <span style={{ width: 24, height: 24, borderRadius: 6, background: 'linear-gradient(#5e5ce6, #4341c9)', display: 'grid', placeItems: 'center' }}>
                    <Sym d="M13 3 5 14h6l-1 7 8-11h-6z" size={15} color="#fff" w={2.2} />
                </span>
                New Shortcut
                <Sym d="M7 10l5 5 5-5" size={14} color={I.muted} w={2.6} />
            </div>
            <Glass x={302} y={58} w={72}>
                Done
            </Glass>

            {/* actions */}
            <div style={{ position: 'absolute', inset: 0, transform: `translateY(${-scroll}px)` }}>
                {frame < T.card1 && (
                    <>
                        <div
                            style={{
                                position: 'absolute',
                                left: CARD.x,
                                top: CARD.y1,
                                width: CARD.w,
                                height: 56,
                                borderRadius: 16,
                                background: I.card,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 10,
                                padding: '0 16px',
                                boxSizing: 'border-box',
                                color: I.link,
                                fontSize: 17,
                                fontWeight: 600
                            }}
                        >
                            <Sym d="M12 5v14M5 12h14" size={20} w={2.4} />
                            Add Action
                        </div>
                        <div style={{ position: 'absolute', left: 32, top: 192, fontSize: 13, fontWeight: 600, color: I.muted }}>Next Action Suggestions</div>
                        {[
                            { name: 'Open App', color: '#5e5ce6', d: 'M5 5h14v14H5z' },
                            { name: 'Show Notification', color: '#ff3b30', d: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20h4' },
                            { name: 'Set Focus', color: '#5e5ce6', d: 'M15 4a8 8 0 1 0 5 13A7 7 0 0 1 15 4z' }
                        ].map((r, i) => (
                            <div
                                key={r.name}
                                style={{
                                    position: 'absolute',
                                    left: CARD.x,
                                    top: 214 + 52 * i,
                                    width: CARD.w,
                                    height: 48,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 12,
                                    padding: '0 14px',
                                    boxSizing: 'border-box',
                                    fontSize: 17
                                }}
                            >
                                <ActionIcon r={r} size={28} />
                                {r.name}
                            </div>
                        ))}
                    </>
                )}
                <Card y={CARD.y1} h={56} at={T.card1} r={R.screenshot}>
                    Take Screenshot
                </Card>
                <Card
                    y={CARD.y2}
                    h={header2 + rowsH}
                    at={T.card2}
                    r={R.url}
                    chevron={frame >= T.more ? 'down' : 'right'}
                    rows={
                        <div style={{ position: 'absolute', left: 0, right: 0, top: header2 }}>
                            <Row h={grow(T.more)} label="Method" right={<Value>{frame >= T.post ? 'POST' : 'GET'}</Value>} hot={frame >= T.method - 1 && frame < T.post + 4} />
                            <Row h={grow(T.more)} label="Headers" right={<span style={{ color: I.muted }}>None</span>} />
                            <Row h={grow(T.post)} label="Request Body" right={<Value>{frame >= T.form ? 'Form' : 'JSON'}</Value>} hot={frame >= T.body - 1 && frame < T.form + 4} />
                            {frame >= T.file && (
                                <div
                                    style={{ height: grow(T.file), overflow: 'hidden', borderTop: `1px solid ${I.sep}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', fontSize: 16 }}
                                >
                                    <span style={{ width: 168, padding: '0 16px', boxSizing: 'border-box', color: frame >= T.keyTap ? '#fff' : I.muted }}>
                                        {typingKey ? (
                                            <Editing>{frame >= T.keyType && <Typed text="file" at={T.keyType} cps={14} caret={false} />}</Editing>
                                        ) : frame >= T.valueTap ? (
                                            <Value>file</Value>
                                        ) : (
                                            'Key'
                                        )}
                                    </span>
                                    <span style={{ width: 1, height: 26, background: I.sep }} />
                                    <span style={{ flex: 1, padding: '0 16px', color: I.muted }}>
                                        {frame >= T.shot ? <Var r={R.screenshot}>Screenshot</Var> : pickingValue ? <Editing>File</Editing> : 'File'}
                                    </span>
                                </div>
                            )}
                            <Row
                                h={grow(T.form)}
                                label={
                                    <span style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#fff' }}>
                                        <span style={{ width: 20, height: 20, borderRadius: '50%', background: I.green, display: 'grid', placeItems: 'center' }}>
                                            <Sym d="M12 6v12M6 12h12" size={14} color="#fff" w={3} />
                                        </span>
                                        Add new field
                                    </span>
                                }
                                hot={frame >= T.addField - 1 && frame < T.file + 4}
                            />
                        </div>
                    }
                >
                    Get contents of{' '}
                    {frame < T.urlTap ? (
                        <Param>URL</Param>
                    ) : !pasted ? (
                        <Editing />
                    ) : (
                        <span style={{ fontSize: 16, color: I.link }}>
                            <Pasted text={URL} at={T.paste} glow="10, 132, 255" />
                        </span>
                    )}
                </Card>
                <Card y={CARD3_Y} h={86} at={T.card3} r={R.dict}>
                    Get <Value>Value</Value> for {card3Key} in <Var r={R.url}>Contents of URL</Var>
                </Card>
                <Card y={CARD3_Y + 96} h={86} at={T.card4} r={R.clipboard} chevron="right">
                    Copy <Var r={R.dict}>Dictionary Value</Var> to clipboard
                </Card>

                {/* Paste callout */}
                {frame >= T.urlTap + 4 && frame < T.paste + 3 && (
                    <div
                        style={{
                            position: 'absolute',
                            left: PASTE_BTN.x - 34,
                            top: PASTE_BTN.y - 18,
                            height: 36,
                            padding: '0 16px',
                            borderRadius: 18,
                            background: frame >= T.paste - 1 ? '#5a5a5e' : '#3a3a3c',
                            display: 'grid',
                            placeItems: 'center',
                            fontSize: 15,
                            fontWeight: 600,
                            boxShadow: '0 6px 18px #000a'
                        }}
                    >
                        Paste
                    </div>
                )}
                <Menu x={METHOD_MENU.x} y={METHOD_MENU.y} at={T.method + 2} until={T.post} items={['GET', 'POST', 'PUT', 'PATCH', 'DELETE']} checked={0} pick={1} />
                <Menu x={BODY_MENU.x} y={BODY_MENU.y} at={T.body + 2} until={T.form} items={['JSON', 'Form', 'File']} checked={0} pick={1} />
                <Menu x={ADD_MENU.x} y={ADD_MENU.y} at={T.addField + 2} until={T.file} items={['Text', 'File']} checked={-1} pick={1} />
            </div>

            {/* bottom bar */}
            <Glass x={16} y={770} w={292} h={52}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: I.muted, fontWeight: 500, fontSize: 16 }}>
                    <Sym d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20" size={18} w={2.2} />
                    Search for apps and actions
                </span>
            </Glass>
            <Glass x={322} y={770} w={52} h={52} hot={frame >= T.run - 1 && frame < T.run + 6}>
                {running ? (
                    <>
                        <span style={{ position: 'absolute', inset: 4, borderRadius: '50%', border: '3px solid #ffffff22', borderTopColor: I.blue, transform: `rotate(${(frame - T.run) * 18}deg)` }} />
                        <span style={{ width: 14, height: 14, borderRadius: 3, background: '#fff' }} />
                    </>
                ) : (
                    <svg width={20} height={20} viewBox="0 0 24 24">
                        <path d="M7 4.5v15l12.5-7.5z" fill="#fff" />
                    </svg>
                )}
            </Glass>
            {varBar > 0 && (
                <div
                    style={{
                        position: 'absolute',
                        left: 16,
                        top: 770 + (1 - varBar) * 90,
                        width: CARD.w,
                        height: 52,
                        borderRadius: 26,
                        background: '#3a3a3cf4',
                        border: `1px solid ${I.glassEdge}`,
                        boxShadow: '0 4px 14px #0007',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '0 10px',
                        boxSizing: 'border-box',
                        fontSize: 15
                    }}
                >
                    <span
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            height: 34,
                            padding: '0 12px 0 6px',
                            borderRadius: 17,
                            background: frame >= T.shot - 1 ? '#0a84ff70' : '#0a84ff33',
                            color: '#fff',
                            fontWeight: 600
                        }}
                    >
                        <ActionIcon r={R.screenshot} size={22} />
                        Screenshot
                    </span>
                    <span style={{ padding: '0 8px', color: I.link, whiteSpace: 'nowrap' }}>Select Variable</span>
                    <span style={{ padding: '0 4px', color: I.link, whiteSpace: 'nowrap' }}>Clipboard</span>
                </div>
            )}
            <Sheet />
            <Keyboard open={kb} action={SEARCHES.some((s) => frame >= s.tap && frame < s.pick + 12) ? 'search' : 'done'} />
            <HomeBar />
        </div>
    )
}

const Alert: React.FC = () => {
    const frame = useCurrentFrame()
    const pop = usePop(T.alert, 15)
    if (frame < T.alert || frame >= T.always + 8) return null
    const out = 1 - tween(frame, T.always + 2, T.always + 8)
    return (
        <>
            <div style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${0.45 * Math.min(pop, out)})` }} />
            <div
                style={{
                    position: 'absolute',
                    left: ALERT.x,
                    top: ALERT.y,
                    width: ALERT.w,
                    padding: '22px 16px 16px',
                    boxSizing: 'border-box',
                    borderRadius: 30,
                    background: '#2c2c2ef6',
                    border: `1px solid ${I.glassEdge}`,
                    boxShadow: '0 24px 60px #000d',
                    opacity: Math.min(pop, out),
                    transform: `scale(${1.08 - 0.08 * pop})`,
                    textAlign: 'center'
                }}
            >
                <div style={{ height: 88, fontSize: 17, lineHeight: '22px', fontWeight: 700 }}>Allow “New Shortcut” to send 1 screenshot to “femboyz.cloud”?</div>
                {['Allow Once', 'Always Allow', "Don't Allow"].map((b, i) => (
                    <div
                        key={b}
                        style={{
                            height: 48,
                            marginTop: 8,
                            borderRadius: 24,
                            display: 'grid',
                            placeItems: 'center',
                            fontSize: 17,
                            fontWeight: 600,
                            background: i === 1 && frame >= T.always - 1 ? '#ffffff40' : '#ffffff1a',
                            color: i === 2 ? '#ff453a' : '#fff'
                        }}
                    >
                        {b}
                    </div>
                ))}
            </div>
        </>
    )
}

const Screen: React.FC = () => {
    const frame = useCurrentFrame()
    if (frame < T.library) return <Safari />
    const flash = frame >= T.run + 2 ? 1 - tween(frame, T.run + 2, T.run + 12) : 0
    return (
        <>
            <Library />
            {frame >= T.editor && <Editor />}
            <Alert />
            <StatusBar />
            {flash > 0 && <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: flash }} />}
        </>
    )
}

// ---------- the video ----------

const cam = (f: number, x: number, y: number, z: number) => ({ f, ...ph(x, y), z })

export const IPhone: React.FC = () => {
    const frame = useCurrentFrame()
    const steps: Step[] = [
        { label: 'Copy', from: 0, to: 70 },
        { label: 'Add actions', from: 70, to: 250 },
        { label: 'Upload', from: 250, to: 466 },
        { label: 'Get link', from: 466, to: 626 },
        { label: 'Run', from: 626, to: IPHONE_FRAMES }
    ]
    const cues: Cue[] = [
        { text: 'Copy the URL', from: 0, to: 70 },
        { text: 'Open Shortcuts, tap ＋', from: 70, to: 112 },
        { text: 'Add Take Screenshot', from: 112, to: 176 },
        { text: 'Add Get Contents of URL', from: 176, to: 250 },
        { text: 'Tap URL, paste', from: 250, to: 288 },
        { text: 'Show More → Method: POST', from: 288, to: 336 },
        { text: 'Request Body: Form', from: 336, to: 366 },
        { text: 'Add a File field named file', from: 366, to: 424 },
        { text: 'Set it to Screenshot', from: 424, to: 466 },
        { text: 'Add Get Dictionary Value', from: 466, to: 528 },
        { text: 'Key: url', from: 528, to: 566 },
        { text: 'Add Copy to Clipboard', from: 566, to: 626 },
        { text: 'Tap ▶, then Always Allow', from: 626, to: T.done },
        { text: 'The link is on your clipboard', from: T.done, to: 740 },
        { text: 'Tip: run it with Back Tap or the Action button', from: 740, to: IPHONE_FRAMES }
    ]
    const bottom = 630
    const sheet = 470
    return (
        <Frame total={IPHONE_FRAMES}>
            <Stage>
                <Camera
                    shots={[
                        cam(0, 195, 422, 0.6),
                        cam(12, 195, 422, 0.6),
                        cam(28, 175, 400, 1.55),
                        cam(69, 175, 400, 1.55),
                        cam(70, 195, 262, 1.25),
                        cam(100, 195, 262, 1.25),
                        cam(112, 195, bottom, 1.3),
                        cam(122, 195, bottom, 1.3),
                        cam(132, 195, sheet, 1.4),
                        cam(156, 195, sheet, 1.4),
                        cam(168, 195, 262, 1.25),
                        cam(180, 195, 262, 1.25),
                        cam(192, 195, bottom, 1.3),
                        cam(198, 195, bottom, 1.3),
                        cam(208, 195, sheet, 1.4),
                        cam(232, 195, sheet, 1.4),
                        cam(244, 195, 250, 1.6),
                        cam(288, 195, 250, 1.6),
                        cam(300, 195, 365, 1.45),
                        cam(394, 195, 365, 1.45),
                        cam(406, 195, 440, 1.45),
                        cam(426, 195, 440, 1.45),
                        cam(438, 195, 620, 1.2),
                        cam(452, 195, 620, 1.2),
                        cam(462, 195, 380, 1.3),
                        cam(466, 195, 380, 1.3),
                        cam(476, 195, bottom, 1.3),
                        cam(480, 195, bottom, 1.3),
                        cam(490, 195, sheet, 1.4),
                        cam(514, 195, sheet, 1.4),
                        cam(526, 195, 560, 1.5),
                        cam(540, 195, 560, 1.5),
                        cam(550, 195, 450, 1.5),
                        cam(560, 195, 450, 1.5),
                        cam(570, 195, bottom, 1.3),
                        cam(576, 195, bottom, 1.3),
                        cam(586, 195, sheet, 1.4),
                        cam(608, 195, sheet, 1.4),
                        cam(620, 195, 400, 0.88),
                        cam(630, 195, 400, 0.88),
                        cam(638, 195, 430, 0.62),
                        cam(650, 195, 430, 0.62),
                        cam(662, 195, 420, 1.3),
                        cam(686, 195, 420, 1.3),
                        cam(698, 195, 430, 0.62)
                    ]}
                >
                    <div style={{ position: 'absolute', left: -500, top: -400, width: 2280, height: 1700, background: 'radial-gradient(circle at 50% 45%, #2a2440 0%, #141218 45%, #0b0a0d 80%)' }} />
                    <Phone bg={frame < T.library ? '#1b1a1a' : '#000'}>
                        <Screen />
                        {frame < T.library && <StatusBar />}
                    </Phone>
                    <Touches />
                </Camera>
                <Toast at={T.done} />
            </Stage>
            <CueBar steps={steps} cues={cues} />
        </Frame>
    )
}
