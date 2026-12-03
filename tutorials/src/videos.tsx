import React from 'react'
import { Sequence, useCurrentFrame } from 'remotion'
import { Btn, C, Camera, CommandCard, CueBar, Cursor, Frame, Key, monoFamily, Pasted, ShotStep, Stage, StepBar, tween, Typed, usePop, W, Win, type Cue, type Step } from './kit'

const LINUX_CMD = `sh -c 'flameshot gui --raw > /tmp/shot.png && curl -sF file=@/tmp/shot.png …'`
const MAC_CMD = `rm -f /tmp/shot.png; screencapture -i /tmp/shot.png && curl -sF …`

function Tutorial({ steps, total, cues, children }: { steps: Step[]; total: number; cues?: Cue[]; children: React.ReactNode }) {
    return (
        <Frame total={total}>
            <Stage>{children}</Stage>
            {cues ? <CueBar steps={steps} cues={cues} /> : <StepBar steps={steps} />}
        </Frame>
    )
}

/** A file icon that can sit on the desktop. */
const FileIcon: React.FC<{ x: number; y: number; name: string; at?: number }> = ({ x, y, name, at = 0 }) => {
    const pop = usePop(at)
    const frame = useCurrentFrame()
    if (frame < at) return null
    return (
        <div style={{ position: 'absolute', left: x, top: y, width: 150, textAlign: 'center', transform: `scale(${pop})` }}>
            <svg viewBox="0 0 48 56" width={64} height={74}>
                <path d="M4 2h28l12 12v40H4z" fill={C.panel} stroke={C.lineStrong} strokeWidth={2} />
                <path d="M32 2v12h12" fill="none" stroke={C.lineStrong} strokeWidth={2} />
                <rect x={10} y={30} width={28} height={12} fill={C.accent} />
            </svg>
            <div style={{ marginTop: 8, fontSize: 16, color: C.text }}>{name}</div>
        </div>
    )
}

// ShareX: download the config, open it, screenshot.
export const ShareX: React.FC = () => {
    const frame = useCurrentFrame()
    const fly = tween(frame, 52, 84)
    return (
        <Tutorial
            total={300}
            steps={[
                { label: 'Download', from: 0, to: 95 },
                { label: 'Open', from: 95, to: 190 },
                { label: 'Screenshot', from: 190, to: 300 }
            ]}
            cues={[
                { text: 'Download the ShareX config', from: 0, to: 95 },
                { text: 'Open it, click Yes', from: 95, to: 190 },
                { text: 'Press PrtSc, drag a box', from: 190, to: 262 },
                { text: 'The link is on your clipboard', from: 262, to: 300 }
            ]}
        >
            <Sequence durationInFrames={95}>
                <Camera shots={[{ f: 0, x: 480, y: 262, z: 1 }, { f: 12, x: 480, y: 262, z: 1 }, { f: 38, x: 590, y: 360, z: 1.7 }, { f: 56, x: 590, y: 360, z: 1.7 }, { f: 84, x: 440, y: 350, z: 1.3 }]}>
                    <MiniSite />
                    <Cursor path={[{ f: 0, x: 600, y: 505 }, { f: 14, x: 600, y: 505 }, { f: 40, x: 600, y: 428 }, { f: 95, x: 600, y: 428 }]} clicks={[45]} />
                    {frame >= 50 && (
                        <div
                            style={{
                                position: 'absolute',
                                // out of the button, arcing over to the empty left side of the page
                                left: 505 + (179 - 505) * fly,
                                top: 407 + (407 - 407) * fly - Math.sin(fly * Math.PI) * 90,
                                height: 42,
                                display: 'flex',
                                alignItems: 'center',
                                padding: '0 14px',
                                fontSize: 16,
                                fontFamily: monoFamily,
                                background: C.deep,
                                border: `1px solid ${C.green}`,
                                color: C.green,
                                opacity: tween(frame, 50, 54) * (1 - tween(frame, 84, 92))
                            }}
                        >
                            femboyz.cloud.sxcu
                        </div>
                    )}
                </Camera>
            </Sequence>

            <Sequence from={95} durationInFrames={95}>
                <Camera shots={[{ f: 0, x: 200, y: 230, z: 1.8 }, { f: 30, x: 200, y: 230, z: 1.8 }, { f: 46, x: 420, y: 237, z: 1.3 }]}>
                    <OpenStep />
                </Camera>
            </Sequence>

            <Sequence from={190}>
                <ShotStep keyLabel="PrtSc" />
            </Sequence>
        </Tutorial>
    )
}

/** The site with the Screenshots dropdown open. Window 150,28 660×467; every inset 28, panel padding 16, gaps 14. */
const MiniSite: React.FC = () => (
    <Win x={150} y={28} w={660} h={467} title="femboyz.cloud">
        <div style={{ padding: 28, display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
            <div style={{ height: 41, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 26, lineHeight: '32px', fontWeight: 700, color: C.accent }}>femboyz.cloud</span>
                <span style={{ height: 41, display: 'flex', alignItems: 'center', padding: '0 16px', fontSize: 16, border: '1px solid #fff', color: '#fff' }}>Screenshots</span>
            </div>
            <div
                style={{
                    alignSelf: 'flex-end',
                    width: 320,
                    marginTop: 12,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14,
                    border: `1px solid ${C.lineStrong}`,
                    background: C.bg
                }}
            >
                <div style={{ height: 35, display: 'flex', padding: 3, border: `1px solid ${C.line}`, background: C.deep, fontSize: 13 }}>
                    {['ShareX', 'Linux', 'macOS', 'iPhone', 'curl'].map((t, i) => (
                        <span key={t} style={{ flex: 1, display: 'grid', placeItems: 'center', background: i === 0 ? C.accent : 'none', color: i === 0 ? '#fff' : C.dim }}>
                            {t}
                        </span>
                    ))}
                </div>
                <div style={{ position: 'relative', height: 179, background: C.deep, border: `1px solid ${C.line}` }}>
                    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 22, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', borderTop: `1px solid ${C.line}` }}>
                        {[0, 1, 2].map((i) => (
                            <span key={i} style={{ borderLeft: i ? `1px solid ${C.line}` : 'none', borderTop: i === 0 ? `2px solid ${C.accent}` : 'none' }} />
                        ))}
                    </div>
                </div>
                <div style={{ display: 'flex' }}>
                    <Btn pressAt={45} style={{ height: 42, fontSize: 16, lineHeight: '20px', padding: '0 16px' }}>
                        ↓ Download ShareX config
                    </Btn>
                </div>
            </div>
        </div>
    </Win>
)

const OpenStep: React.FC = () => {
    const frame = useCurrentFrame()
    const gone = tween(frame, 76, 84)
    return (
        <>
            <FileIcon x={90} y={150} name="femboyz.cloud.sxcu" />
            {frame >= 34 && gone < 1 && (
                <div style={{ opacity: 1 - gone }}>
                    <Win x={290} y={120} w={460} h={234} title="ShareX" at={34}>
                        <div style={{ padding: '28px 28px 0', fontSize: 22, lineHeight: '31px' }}>
                            Use <b style={{ color: C.accent }}>femboyz.cloud</b> as your uploader?
                        </div>
                        <div style={{ position: 'absolute', right: 28, bottom: 28, display: 'flex', gap: 12 }}>
                            <Btn variant="ghost" style={{ color: C.muted, borderColor: C.lineStrong }}>
                                No
                            </Btn>
                            <Btn pressAt={70}>Yes</Btn>
                        </div>
                    </Win>
                </div>
            )}
            <Cursor
                path={[
                    { f: 0, x: 420, y: 420 },
                    { f: 20, x: 165, y: 195 },
                    { f: 44, x: 165, y: 195 },
                    { f: 64, x: 683, y: 301 },
                    { f: 95, x: 683, y: 301 }
                ]}
                clicks={[24, 30, 70]}
            />
        </>
    )
}

// Linux: copy the command, bind it to a key, screenshot.
export const Linux: React.FC = () => (
    <Tutorial
        total={300}
        steps={[
            { label: 'Copy', from: 0, to: 80 },
            { label: 'Bind a key', from: 80, to: 190 },
            { label: 'Screenshot', from: 190, to: 300 }
        ]}
        cues={[
            { text: 'Copy the command', from: 0, to: 80 },
            { text: 'Settings → Keyboard → Custom shortcut', from: 80, to: 136 },
            { text: 'Paste the command, pick a key', from: 136, to: 190 },
            { text: 'Press Print, drag a box', from: 190, to: 262 },
            { text: 'The link is on your clipboard', from: 262, to: 300 }
        ]}
    >
        <Sequence durationInFrames={80}>
            <CopyStep cmd={LINUX_CMD} />
        </Sequence>
        <Sequence from={80} durationInFrames={110}>
            <BindStep title="Keyboard shortcuts" keyLabel="Print" />
        </Sequence>
        <Sequence from={190}>
            <ShotStep keyLabel="Print" />
        </Sequence>
    </Tutorial>
)

// macOS: copy the command, build a Shortcut around it, give it a key, screenshot.
export const MacOS: React.FC = () => (
    <Tutorial
        total={360}
        steps={[
            { label: 'Copy', from: 0, to: 70 },
            { label: 'Add script', from: 70, to: 170 },
            { label: 'Hotkey', from: 170, to: 250 },
            { label: 'Screenshot', from: 250, to: 360 }
        ]}
        cues={[
            { text: 'Copy the command', from: 0, to: 70 },
            { text: 'Open the Shortcuts app, click ＋', from: 70, to: 106 },
            { text: 'Add “Run Shell Script”', from: 106, to: 140 },
            { text: 'Paste the command into it', from: 140, to: 170 },
            { text: 'Open ⓘ Details', from: 170, to: 206 },
            { text: 'Add Keyboard Shortcut, press keys', from: 206, to: 250 },
            { text: 'Press ⌃⇧2, drag a box', from: 250, to: 322 },
            { text: 'The link is on your clipboard', from: 322, to: 360 }
        ]}
    >
        <Sequence durationInFrames={70}>
            <CopyStep cmd={MAC_CMD} />
        </Sequence>
        <Sequence from={70} durationInFrames={100}>
            <Camera shots={[{ f: 0, x: 480, y: 280, z: 1.2 }, { f: 30, x: 480, y: 280, z: 1.2 }, { f: 44, x: 580, y: 270, z: 1.35 }, { f: 64, x: 580, y: 270, z: 1.35 }, { f: 76, x: 420, y: 300, z: 1.45 }]}>
                <MacScriptStep />
            </Camera>
        </Sequence>
        <Sequence from={170} durationInFrames={80}>
            <Camera shots={[{ f: 0, x: 420, y: 300, z: 1.45 }, { f: 12, x: 500, y: 290, z: 1.2 }]}>
                <MacHotkeyStep />
            </Camera>
        </Sequence>
        <Sequence from={250}>
            <ShotStep keyLabel="⌃+⇧+2" />
        </Sequence>
    </Tutorial>
)

// Shortcuts-like window: x 120, y 84, 720×392. Body origin (121, 123): a 52px toolbar, then a 300px main area.
// Editor layout: canvas on the left, a 260px side panel on the right; insets 28 in the canvas, 16 in the panel.
const MAC = { x: 120, y: 84, w: 720, h: 392 }

const ToolbarButton: React.FC<{ glyph: string; pressAt: number }> = ({ glyph, pressAt }) => {
    const frame = useCurrentFrame()
    const lit = frame >= pressAt && frame < pressAt + 8
    return (
        <div
            style={{
                position: 'absolute',
                right: 16,
                top: 8,
                width: 36,
                height: 36,
                display: 'grid',
                placeItems: 'center',
                fontSize: 22,
                color: lit ? '#fff' : C.text,
                background: lit ? C.accent : 'transparent',
                border: `1px solid ${lit ? C.accent : C.lineStrong}`
            }}
        >
            {glyph}
        </div>
    )
}

const Toolbar: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 52, borderBottom: `1px solid ${C.line}` }}>
        <div style={{ position: 'absolute', left: 28, top: 0, height: 52, display: 'flex', alignItems: 'center', fontSize: 18, fontWeight: 600 }}>{title}</div>
        {children}
    </div>
)

const SidePanel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div style={{ position: 'absolute', left: 458, right: 0, top: 52, bottom: 0, padding: 16, borderLeft: `1px solid ${C.line}`, background: C.bg }}>{children}</div>
)

/** The Run Shell Script block on the canvas: x 149–551, header 46, code 120. */
const ScriptBlock: React.FC<{ at: number; pasteAt: number; focusFrom?: number }> = ({ at, pasteAt, focusFrom }) => {
    const frame = useCurrentFrame()
    const pop = usePop(at)
    if (frame < at) return null
    const focus = focusFrom !== undefined && frame >= focusFrom
    return (
        <div
            style={{
                position: 'absolute',
                left: 28,
                right: 260 + 28,
                top: 80,
                border: `1px solid ${focus ? C.accent : C.lineStrong}`,
                background: C.deep,
                opacity: pop,
                transform: `translateY(${(1 - pop) * 14}px)`
            }}
        >
            <div style={{ height: 46, display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', fontSize: 17, fontWeight: 600, borderBottom: `1px solid ${C.line}` }}>
                <span style={{ color: C.accent, fontFamily: monoFamily }}>›_</span> Run Shell Script
            </div>
            <div style={{ height: 120, padding: '14px 16px', fontFamily: monoFamily, fontSize: 15, lineHeight: 1.5, color: C.text }}>
                {frame < pasteAt ? <span style={{ color: C.dim }}>{focus ? '' : 'echo "Hello World"'}</span> : <Pasted text={MAC_CMD} at={pasteAt} />}
            </div>
        </div>
    )
}

const MacScriptStep: React.FC = () => {
    const frame = useCurrentFrame()
    const editor = frame >= 24
    return (
        <>
            <Win x={MAC.x} y={MAC.y} w={MAC.w} h={MAC.h} title="Shortcuts">
                {!editor ? (
                    <>
                        <Toolbar title="All Shortcuts">
                            <ToolbarButton glyph="＋" pressAt={18} />
                        </Toolbar>
                        <div style={{ position: 'absolute', left: 28, top: 80, display: 'flex', gap: 16 }}>
                            {['Timer', 'Notes', 'Music'].map((t) => (
                                <div key={t} style={{ width: 200, height: 110, padding: 14, fontSize: 17, fontWeight: 600, background: C.panel, border: `1px solid ${C.line}`, borderTop: `3px solid ${C.lineStrong}` }}>
                                    {t}
                                </div>
                            ))}
                        </div>
                    </>
                ) : (
                    <>
                        <Toolbar title="New Shortcut">
                            <ToolbarButton glyph="ⓘ" pressAt={999} />
                        </Toolbar>
                        <ScriptBlock at={62} pasteAt={80} focusFrom={76} />
                        {frame < 62 && (
                            <div style={{ position: 'absolute', left: 28, top: 80, width: 402, height: 168, display: 'grid', placeItems: 'center', fontSize: 16, color: C.dim, border: `1px dashed ${C.line}` }}>
                                Add actions from the right
                            </div>
                        )}
                        <SidePanel>
                            <div style={{ height: 40, display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px', fontSize: 16, background: C.deep, border: `1px solid ${frame >= 40 && frame < 62 ? C.accent : C.line}` }}>
                                <span style={{ color: C.dim }}>⌕</span>
                                {frame >= 40 ? <Typed text="Run Shell" at={42} cps={36} caret={frame < 62} /> : <span style={{ color: C.dim }}>Search for apps and actions</span>}
                            </div>
                            {frame >= 50 && (
                                <div
                                    style={{
                                        marginTop: 12,
                                        height: 44,
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 10,
                                        padding: '0 12px',
                                        fontSize: 16,
                                        fontWeight: 600,
                                        background: frame >= 60 && frame < 66 ? C.accent : C.panel,
                                        border: `1px solid ${C.line}`
                                    }}
                                >
                                    <span style={{ color: frame >= 60 && frame < 66 ? '#fff' : C.accent, fontFamily: monoFamily }}>›_</span> Run Shell Script
                                </div>
                            )}
                        </SidePanel>
                    </>
                )}
            </Win>
            <Cursor
                path={[
                    { f: 0, x: 480, y: 420 },
                    { f: 14, x: 805, y: 149 },
                    { f: 28, x: 805, y: 149 },
                    { f: 38, x: 700, y: 211 },
                    { f: 48, x: 700, y: 211 },
                    { f: 56, x: 700, y: 265 },
                    { f: 64, x: 700, y: 265 },
                    { f: 72, x: 350, y: 309 },
                    { f: 100, x: 350, y: 309 }
                ]}
                clicks={[18, 40, 60, 76]}
            />
            {frame >= 78 && frame < 92 && (
                <div style={{ position: 'absolute', left: 372, top: 330 }}>
                    <Cap k="⌘" />
                    <span style={{ display: 'inline-block', width: 6 }} />
                    <Cap k="V" />
                </div>
            )}
        </>
    )
}

const MacHotkeyStep: React.FC = () => {
    const frame = useCurrentFrame()
    const details = frame >= 20
    const recording = frame >= 38
    return (
        <>
            <Win x={MAC.x} y={MAC.y} w={MAC.w} h={MAC.h} title="Shortcuts">
                <Toolbar title="New Shortcut">
                    <ToolbarButton glyph="ⓘ" pressAt={18} />
                </Toolbar>
                <ScriptBlock at={-10} pasteAt={-10} />
                <SidePanel>
                    {!details ? (
                        <div style={{ fontSize: 16, color: C.dim }}>Search for apps and actions</div>
                    ) : (
                        <>
                            <div style={{ fontSize: 16, lineHeight: '20px', fontWeight: 600 }}>Details</div>
                            <div
                                style={{
                                    marginTop: 16,
                                    height: 42,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: recording ? 'flex-start' : 'center',
                                    gap: 8,
                                    padding: '0 12px',
                                    fontSize: 16,
                                    fontWeight: 600,
                                    color: recording ? C.text : '#fff',
                                    background: recording ? C.deep : frame >= 34 ? C.accent : C.panel,
                                    border: `1px solid ${recording ? C.accent : C.lineStrong}`
                                }}
                            >
                                {!recording ? (
                                    'Add Keyboard Shortcut'
                                ) : frame >= 50 ? (
                                    ['⌃', '⇧', '2'].map((k) => <Cap key={k} k={k} />)
                                ) : (
                                    <span style={{ color: C.dim, fontWeight: 400 }}>Press keys…</span>
                                )}
                            </div>
                        </>
                    )}
                </SidePanel>
            </Win>
            <Cursor
                path={[
                    { f: 0, x: 350, y: 309 },
                    { f: 14, x: 805, y: 149 },
                    { f: 22, x: 805, y: 149 },
                    { f: 32, x: 709, y: 248 },
                    { f: 80, x: 709, y: 248 }
                ]}
                clicks={[18, 36]}
            />
            {frame >= 44 && frame < 64 && <Key label="⌃+⇧+2" pressAt={50} x={350} y={425} at={44} out={58} />}
        </>
    )
}

const CopyStep: React.FC<{ cmd: string }> = ({ cmd }) => (
    <Camera shots={[{ f: 0, x: 480, y: 254, z: 1.4 }, { f: 16, x: 480, y: 254, z: 1.4 }, { f: 40, x: 640, y: 254, z: 1.9 }]}>
        <CommandCard text={cmd} copyAt={40} x={90} y={225} w={780} />
        <Cursor path={[{ f: 0, x: 600, y: 420 }, { f: 12, x: 600, y: 420 }, { f: 36, x: 815, y: 254 }, { f: 80, x: 815, y: 254 }]} clicks={[40]} />
    </Camera>
)

const Field: React.FC<{ label: string; children: React.ReactNode; y: number; focus?: boolean }> = ({ label, children, y, focus }) => (
    <div style={{ position: 'absolute', left: 28, right: 28, top: y }}>
        <div style={{ fontSize: 15, lineHeight: '18px', color: C.dim, marginBottom: 8 }}>{label}</div>
        <div
            style={{
                height: 46,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '0 14px',
                fontSize: 17,
                background: C.deep,
                border: `1px solid ${focus ? C.accent : C.line}`,
                whiteSpace: 'nowrap',
                overflow: 'hidden'
            }}
        >
            {children}
        </div>
    </div>
)

const Cap: React.FC<{ k: string }> = ({ k }) => (
    <span style={{ padding: '3px 10px', fontSize: 15, fontWeight: 600, border: `1px solid ${C.lineStrong}`, background: C.panel }}>{k}</span>
)

const BindStep: React.FC<{ title: string; keyLabel: string }> = ({ title, keyLabel }) => {
    const frame = useCurrentFrame()
    return (
        <Camera shots={[{ f: 0, x: 400, y: 160, z: 1.7 }, { f: 26, x: 400, y: 160, z: 1.7 }, { f: 44, x: 440, y: 250, z: 1.6 }, { f: 60, x: 400, y: 340, z: 1.7 }, { f: 84, x: 490, y: 340, z: 1.4 }]}>
            <Win x={160} y={40} w={640} h={428} title={title}>
                <Field label="Name" y={28} focus={frame < 30}>
                    <Typed text="femboyz.cloud" at={4} caret={frame < 30} />
                </Field>
                <Field label="Command" y={120} focus={frame >= 30 && frame < 56}>
                    <span style={{ fontFamily: monoFamily, fontSize: 15 }}>
                        <Pasted text={LINUX_CMD} at={40} />
                    </span>
                </Field>
                <Field label="Shortcut" y={212} focus={frame >= 56 && frame < 86}>
                    {frame >= 68 ? keyLabel.split('+').map((k) => <Cap key={k} k={k} />) : <span style={{ color: C.dim }}>{frame >= 58 ? 'Press a key…' : ''}</span>}
                </Field>
                <div style={{ position: 'absolute', right: 28, bottom: 28 }}>
                    <Btn pressAt={92}>Add</Btn>
                </div>
            </Win>
            <Cursor
                path={[
                    { f: 0, x: 600, y: 140 },
                    { f: 26, x: 500, y: 248 },
                    { f: 52, x: 500, y: 248 },
                    { f: 56, x: 500, y: 340 },
                    { f: 70, x: 500, y: 340 },
                    { f: 88, x: 732, y: 415 },
                    { f: 110, x: 732, y: 415 }
                ]}
                clicks={[32, 58, 92]}
            />
        </Camera>
    )
}

// iPhone: build the Shortcut, run it.
const PHONE = { x: 330, y: 18, w: 300, h: 484 }

const Phone: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div
        style={{
            position: 'absolute',
            left: PHONE.x,
            top: PHONE.y,
            width: PHONE.w,
            height: PHONE.h,
            borderRadius: 42,
            border: `2px solid ${C.lineStrong}`,
            background: C.deep,
            overflow: 'hidden',
            boxShadow: '0 30px 70px #000c'
        }}
    >
        <div style={{ position: 'absolute', left: '50%', top: 12, width: 90, height: 24, marginLeft: -45, borderRadius: 12, background: '#000' }} />
        <div style={{ position: 'absolute', inset: '52px 16px 16px' }}>{children}</div>
    </div>
)

const Action: React.FC<{ at: number; title: string; sub?: string[] }> = ({ at, title, sub }) => {
    const pop = usePop(at)
    const frame = useCurrentFrame()
    if (frame < at) return null
    return (
        <div
            style={{
                marginBottom: 12,
                padding: '12px 14px',
                background: C.panel,
                border: `1px solid ${C.line}`,
                borderLeft: `3px solid ${C.accent}`,
                borderRadius: 10,
                opacity: pop,
                transform: `translateY(${(1 - pop) * -24}px)`
            }}
        >
            <div style={{ fontSize: 16, fontWeight: 600 }}>{title}</div>
            {sub?.map((s) => (
                <div key={s} style={{ marginTop: 4, fontSize: 13, color: C.muted, fontFamily: monoFamily }}>
                    {s}
                </div>
            ))}
        </div>
    )
}

export const IPhone: React.FC = () => {
    const frame = useCurrentFrame()
    return (
        <Tutorial
            total={270}
            steps={[
                { label: 'Build the Shortcut', from: 0, to: 170 },
                { label: 'Run it', from: 170, to: 270 }
            ]}
            cues={[
                { text: 'New shortcut with these 4 actions', from: 0, to: 170 },
                { text: 'Run it: the link is copied', from: 170, to: 270 }
            ]}
        >
            <Sequence durationInFrames={170}>
                <Camera shots={[{ f: 0, x: 480, y: 140, z: 1.75 }, { f: 34, x: 480, y: 140, z: 1.75 }, { f: 60, x: 480, y: 170, z: 1.75 }, { f: 104, x: 480, y: 200, z: 1.75 }, { f: 140, x: 480, y: 208, z: 1.75 }]}>
                    <Phone>
                        <Action at={8} title="Take Screenshot" />
                        <Action at={40} title="Get Contents of URL" sub={['femboyz.cloud/api/v2/direct', 'POST · Form · file']} />
                        <Action at={84} title="Get Dictionary Value" sub={['url']} />
                        <Action at={120} title="Copy to Clipboard" />
                    </Phone>
                </Camera>
            </Sequence>
            <Sequence from={170}>
                <Camera shots={[{ f: 0, x: 480, y: 150, z: 1.7 }]}>
                    <Phone>
                        <PhoneRun />
                    </Phone>
                    {frame >= 170 && <Tap at={20} x={PHONE.x + 16 + 66} y={PHONE.y + 52 + 60} />}
                </Camera>
            </Sequence>
        </Tutorial>
    )
}

const PhoneRun: React.FC = () => {
    const frame = useCurrentFrame()
    const banner = usePop(34, 16)
    return (
        <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {['femboyz', '', '', ''].map((t, i) => (
                    <div
                        key={i}
                        style={{
                            height: 110,
                            borderRadius: 16,
                            padding: 14,
                            boxSizing: 'border-box',
                            fontSize: 17,
                            fontWeight: 700,
                            background: i === 0 ? C.accent : C.panel,
                            transform: i === 0 ? `scale(${1 - 0.06 * Math.max(0, 1 - Math.abs(frame - 20) / 5)})` : undefined
                        }}
                    >
                        {t}
                    </div>
                ))}
            </div>
            {frame >= 34 && (
                <div
                    style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: -40 + banner * 40,
                        padding: '12px 14px',
                        borderRadius: 14,
                        background: C.panel,
                        border: `1px solid ${C.green}`,
                        opacity: banner
                    }}
                >
                    <div style={{ fontSize: 16, fontWeight: 700, color: C.green }}>✓ Link copied</div>
                    <div style={{ fontSize: 13, color: C.muted, fontFamily: monoFamily, marginTop: 3 }}>femboyz.cloud/7111HNKA</div>
                </div>
            )}
        </>
    )
}

/** A finger tap: a soft circle that presses and expands. */
const Tap: React.FC<{ at: number; x: number; y: number }> = ({ at, x, y }) => {
    const frame = useCurrentFrame()
    const show = tween(frame, at - 10, at - 4) * (1 - tween(frame, at + 6, at + 16))
    const ring = tween(frame, at, at + 14)
    return (
        <>
            <div style={{ position: 'absolute', left: x - 22, top: y - 22, width: 44, height: 44, borderRadius: '50%', background: '#fff', opacity: 0.55 * show }} />
            {frame >= at && (
                <div
                    style={{
                        position: 'absolute',
                        left: x - 22 - 30 * ring,
                        top: y - 22 - 30 * ring,
                        width: 44 + 60 * ring,
                        height: 44 + 60 * ring,
                        borderRadius: '50%',
                        border: '2px solid #fff',
                        opacity: 1 - ring
                    }}
                />
            )}
        </>
    )
}

// curl: run it, read the link.
export const Curl: React.FC = () => {
    const frame = useCurrentFrame()
    const cmd = 'curl -F file=@shot.png https://femboyz.cloud/api/v2/direct'
    const lines: [string, string][] = [
        ['id', '"7111HNKA"'],
        ['type', '"album"'],
        ['url', '"https://femboyz.cloud/7111HNKA"'],
        ['raw_url', '"https://femboyz.cloud/7111HNKA/0"']
    ]
    const hl = tween(frame, 120, 132)
    return (
        <Tutorial
            total={210}
            steps={[
                { label: 'Upload', from: 0, to: 120 },
                { label: 'Get the link', from: 120, to: 210 }
            ]}
            cues={[
                { text: 'Send the file with curl', from: 0, to: 120 },
                { text: 'The link is in "url"', from: 120, to: 210 }
            ]}
        >
            <Camera shots={[{ f: 0, x: 450, y: 150, z: 1.3 }, { f: 70, x: 450, y: 150, z: 1.3 }, { f: 110, x: 450, y: 212, z: 1.3 }]}>
            <Win x={70} y={60} w={W - 140} h={400} title="Terminal">
                <div style={{ padding: 28, fontFamily: monoFamily, fontSize: 19, lineHeight: 1.6 }}>
                    <div>
                        <span style={{ color: C.accent }}>$ </span>
                        <Typed text={cmd} at={6} cps={34} caret={frame < 74} />
                    </div>
                    {frame >= 80 && (
                        <div style={{ color: C.muted }}>
                            {'{'}
                            {lines.map(([k, v], i) => {
                                const isUrl = k === 'url'
                                return (
                                    <div
                                        key={k}
                                        style={{
                                            width: 'fit-content',
                                            marginLeft: 18,
                                            padding: '0 6px',
                                            opacity: tween(frame, 80 + i * 4, 86 + i * 4),
                                            color: isUrl ? (hl > 0 ? C.green : C.text) : C.muted,
                                            background: isUrl ? `rgba(125, 211, 167, ${0.14 * hl})` : 'none',
                                            outline: isUrl && hl > 0 ? `1px solid rgba(125, 211, 167, ${hl})` : 'none'
                                        }}
                                    >
                                        "{k}": {v}
                                        {i < lines.length - 1 ? ',' : ''}
                                    </div>
                                )
                            })}
                            {'}'}
                        </div>
                    )}
                </div>
            </Win>
            </Camera>
        </Tutorial>
    )
}
