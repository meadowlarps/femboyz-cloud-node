import React from 'react'
import { Sequence, useCurrentFrame } from 'remotion'
import { Btn, C, Camera, CommandCard, Cursor, Frame, monoFamily, Pasted, ShotStep, Stage, StepBar, tween, Typed, usePop, W, Win, type Step } from './kit'

const LINUX_CMD = `sh -c 'flameshot gui --raw > /tmp/shot.png && curl -sF file=@/tmp/shot.png …'`
const MAC_CMD = `rm -f /tmp/shot.png; screencapture -i /tmp/shot.png && curl -sF …`

function Tutorial({ steps, total, children }: { steps: Step[]; total: number; children: React.ReactNode }) {
    return (
        <Frame total={total}>
            <Stage>{children}</Stage>
            <StepBar steps={steps} />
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
        >
            <Sequence durationInFrames={95}>
                <Camera shots={[{ f: 0, x: 480, y: 250, z: 1.15 }, { f: 12, x: 480, y: 250, z: 1.15 }, { f: 38, x: 560, y: 330, z: 1.7 }, { f: 56, x: 560, y: 330, z: 1.7 }, { f: 84, x: 400, y: 330, z: 1.3 }]}>
                <Win x={150} y={50} w={660} h={400} title="femboyz.cloud">
                    <div style={{ position: 'absolute', left: 28, top: 26, fontSize: 26, fontWeight: 700, color: C.accent }}>femboyz.cloud</div>
                    <div style={{ position: 'absolute', right: 28, top: 18, padding: '10px 16px', fontSize: 16, border: '1px solid #fff', color: '#fff' }}>Screenshots</div>
                    <div style={{ position: 'absolute', right: 28, top: 76, width: 360, height: 240, border: `1px solid ${C.lineStrong}`, background: C.bg }}>
                        <div style={{ display: 'flex', margin: 18, border: `1px solid ${C.line}`, padding: 3, fontSize: 14, color: C.dim }}>
                            {['ShareX', 'Linux', 'macOS', 'iPhone'].map((t, i) => (
                                <span key={t} style={{ flex: 1, textAlign: 'center', padding: '5px 0', background: i === 0 ? C.accent : 'none', color: i === 0 ? '#fff' : C.dim }}>
                                    {t}
                                </span>
                            ))}
                        </div>
                        <div style={{ margin: '0 18px', height: 104, background: C.deep, border: `1px solid ${C.line}` }} />
                        <div style={{ margin: '16px 18px 0' }}>
                            <Btn pressAt={45} style={{ fontSize: 16, padding: '10px 16px' }}>
                                ↓ Download ShareX config
                            </Btn>
                        </div>
                    </div>
                </Win>
                <Cursor path={[{ f: 0, x: 560, y: 500 }, { f: 14, x: 560, y: 500 }, { f: 40, x: 565, y: 380 }, { f: 95, x: 565, y: 380 }]} clicks={[45]} />
                {frame >= 50 && (
                    <div
                        style={{
                            position: 'absolute',
                            left: 470 + (60 - 470) * fly,
                            top: 400 + (420 - 400) * fly - Math.sin(fly * Math.PI) * 120,
                            padding: '10px 14px',
                            fontSize: 16,
                            fontFamily: monoFamily,
                            background: C.deep,
                            border: `1px solid ${C.green}`,
                            color: C.green,
                            opacity: 1 - tween(frame, 84, 92)
                        }}
                    >
                        femboyz.cloud.sxcu
                    </div>
                )}
                </Camera>
            </Sequence>

            <Sequence from={95} durationInFrames={95}>
                <Camera shots={[{ f: 0, x: 200, y: 230, z: 1.8 }, { f: 30, x: 200, y: 230, z: 1.8 }, { f: 46, x: 520, y: 240, z: 1.6 }]}>
                    <OpenStep />
                </Camera>
            </Sequence>

            <Sequence from={190}>
                <ShotStep keyLabel="PrtSc" />
            </Sequence>
        </Tutorial>
    )
}

const OpenStep: React.FC = () => {
    const frame = useCurrentFrame()
    const gone = tween(frame, 76, 84)
    return (
        <>
            <FileIcon x={90} y={150} name="femboyz.cloud.sxcu" />
            {frame >= 34 && gone < 1 && (
                <div style={{ opacity: 1 - gone }}>
                    <Win x={290} y={120} w={460} h={230} title="ShareX" at={34}>
                        <div style={{ padding: '30px 30px 0', fontSize: 22, lineHeight: 1.4 }}>
                            Use <b style={{ color: C.accent }}>femboyz.cloud</b> as your uploader?
                        </div>
                        <div style={{ position: 'absolute', right: 26, bottom: 26, display: 'flex', gap: 12 }}>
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
                    { f: 64, x: 688, y: 304 },
                    { f: 95, x: 688, y: 304 }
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

// macOS: copy the command, make a Shortcut with a key, screenshot.
export const MacOS: React.FC = () => (
    <Tutorial
        total={300}
        steps={[
            { label: 'Copy', from: 0, to: 80 },
            { label: 'Add a shortcut', from: 80, to: 190 },
            { label: 'Screenshot', from: 190, to: 300 }
        ]}
    >
        <Sequence durationInFrames={80}>
            <CopyStep cmd={MAC_CMD} />
        </Sequence>
        <Sequence from={80} durationInFrames={110}>
            <MacShortcutStep />
        </Sequence>
        <Sequence from={190}>
            <ShotStep keyLabel="⌃+⇧+2" />
        </Sequence>
    </Tutorial>
)

const CopyStep: React.FC<{ cmd: string }> = ({ cmd }) => (
    <Camera shots={[{ f: 0, x: 480, y: 254, z: 1.4 }, { f: 16, x: 480, y: 254, z: 1.4 }, { f: 40, x: 640, y: 254, z: 1.9 }]}>
        <CommandCard text={cmd} copyAt={40} x={90} y={225} w={780} />
        <Cursor path={[{ f: 0, x: 600, y: 420 }, { f: 12, x: 600, y: 420 }, { f: 36, x: 815, y: 254 }, { f: 80, x: 815, y: 254 }]} clicks={[40]} />
    </Camera>
)

const Field: React.FC<{ label: string; children: React.ReactNode; y: number; focus?: boolean }> = ({ label, children, y, focus }) => (
    <div style={{ position: 'absolute', left: 30, right: 30, top: y }}>
        <div style={{ fontSize: 15, color: C.dim, marginBottom: 8 }}>{label}</div>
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
        <Camera shots={[{ f: 0, x: 400, y: 160, z: 1.7 }, { f: 26, x: 400, y: 160, z: 1.7 }, { f: 44, x: 440, y: 250, z: 1.6 }, { f: 60, x: 400, y: 340, z: 1.7 }, { f: 84, x: 500, y: 385, z: 1.4 }]}>
            <Win x={160} y={40} w={640} h={420} title={title}>
                <Field label="Name" y={24} focus={frame < 30}>
                    <Typed text="femboyz.cloud" at={4} caret={frame < 30} />
                </Field>
                <Field label="Command" y={114} focus={frame >= 30 && frame < 56}>
                    <span style={{ fontFamily: monoFamily, fontSize: 15 }}>
                        <Pasted text={LINUX_CMD} at={40} />
                    </span>
                </Field>
                <Field label="Shortcut" y={204} focus={frame >= 56 && frame < 86}>
                    {frame >= 68 ? keyLabel.split('+').map((k) => <Cap key={k} k={k} />) : <span style={{ color: C.dim }}>{frame >= 58 ? 'Press a key…' : ''}</span>}
                </Field>
                <div style={{ position: 'absolute', right: 30, bottom: 26 }}>
                    <Btn pressAt={92}>Add</Btn>
                </div>
            </Win>
            <Cursor
                path={[
                    { f: 0, x: 600, y: 140 },
                    { f: 26, x: 500, y: 238 },
                    { f: 52, x: 500, y: 238 },
                    { f: 56, x: 500, y: 328 },
                    { f: 70, x: 500, y: 328 },
                    { f: 88, x: 735, y: 432 },
                    { f: 110, x: 735, y: 432 }
                ]}
                clicks={[32, 58, 92]}
            />
        </Camera>
    )
}

const MacShortcutStep: React.FC = () => {
    const frame = useCurrentFrame()
    return (
        <Camera shots={[{ f: 0, x: 470, y: 170, z: 1.6 }, { f: 44, x: 470, y: 170, z: 1.6 }, { f: 60, x: 440, y: 340, z: 1.7 }, { f: 84, x: 500, y: 385, z: 1.4 }]}>
            <Win x={160} y={40} w={640} h={420} title="Shortcuts">
                <div style={{ position: 'absolute', left: 30, right: 30, top: 24, border: `1px solid ${C.lineStrong}`, background: C.deep }}>
                    <div style={{ padding: '12px 16px', fontSize: 17, fontWeight: 600, borderBottom: `1px solid ${C.line}` }}>
                        <span style={{ color: C.accent }}>›_</span> Run Shell Script
                    </div>
                    <div style={{ height: 120, padding: '14px 16px', fontFamily: monoFamily, fontSize: 15, lineHeight: 1.5, color: C.text, whiteSpace: 'normal' }}>
                        <Pasted text={MAC_CMD} at={30} />
                    </div>
                </div>
                <Field label="Keyboard shortcut" y={230} focus={frame >= 52 && frame < 90}>
                    {frame >= 66 ? ['⌃', '⇧', '2'].map((k) => <Cap key={k} k={k} />) : <span style={{ color: C.dim }}>{frame >= 54 ? 'Press keys…' : ''}</span>}
                </Field>
                <div style={{ position: 'absolute', right: 30, bottom: 26 }}>
                    <Btn pressAt={92}>Done</Btn>
                </div>
            </Win>
            <Cursor
                path={[
                    { f: 0, x: 600, y: 380 },
                    { f: 18, x: 420, y: 190 },
                    { f: 40, x: 420, y: 190 },
                    { f: 52, x: 480, y: 354 },
                    { f: 70, x: 480, y: 354 },
                    { f: 88, x: 735, y: 432 },
                    { f: 110, x: 735, y: 432 }
                ]}
                clicks={[22, 54, 92]}
            />
        </Camera>
    )
}

// iPhone: build the Shortcut, run it.
const PHONE = { x: 330, y: 18, w: 300, h: 500 }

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
        >
            <Sequence durationInFrames={170}>
                <Camera shots={[{ f: 0, x: 480, y: 130, z: 1.75 }, { f: 34, x: 480, y: 130, z: 1.75 }, { f: 60, x: 480, y: 180, z: 1.75 }, { f: 104, x: 480, y: 240, z: 1.75 }, { f: 140, x: 480, y: 290, z: 1.75 }]}>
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
        >
            <Camera shots={[{ f: 0, x: 440, y: 150, z: 1.3 }, { f: 70, x: 440, y: 150, z: 1.3 }, { f: 100, x: 400, y: 190, z: 1.5 }, { f: 130, x: 360, y: 205, z: 1.75 }]}>
            <Win x={70} y={60} w={W - 140} h={400} title="Terminal">
                <div style={{ padding: '24px 26px', fontFamily: monoFamily, fontSize: 19, lineHeight: 1.6 }}>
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
                                            paddingLeft: 24,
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
