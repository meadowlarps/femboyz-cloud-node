import React from 'react'
import { Composition } from 'remotion'
import { H, W } from './kit'
import { Curl, IPhone, Linux, MacOS, ShareX } from './videos'

// ids are the output file names in client/static/tutorials/
export const VIDEOS = [
    { id: 'sharex', component: ShareX, frames: 300 },
    { id: 'linux', component: Linux, frames: 300 },
    { id: 'macos', component: MacOS, frames: 360 },
    { id: 'iphone', component: IPhone, frames: 270 },
    { id: 'curl', component: Curl, frames: 210 }
] as const

export const Root: React.FC = () => (
    <>
        {VIDEOS.map((v) => (
            <Composition key={v.id} id={v.id} component={v.component} durationInFrames={v.frames} fps={30} width={W} height={H} />
        ))}
    </>
)
