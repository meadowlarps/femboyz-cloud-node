import React from 'react'
import { Composition } from 'remotion'
import { H, W } from './kit'
import { ShareX, SHAREX_FRAMES } from './sharex'
import { Linux, LINUX_FRAMES } from './linux'
import { MacOS, MACOS_FRAMES } from './macos'
import { IPhone, IPHONE_FRAMES } from './iphone'

// ids are the output file names in client/static/tutorials/
export const VIDEOS = [
    { id: 'sharex', component: ShareX, frames: SHAREX_FRAMES },
    { id: 'linux', component: Linux, frames: LINUX_FRAMES },
    { id: 'macos', component: MacOS, frames: MACOS_FRAMES },
    { id: 'iphone', component: IPhone, frames: IPHONE_FRAMES }
] as const

export const Root: React.FC = () => (
    <>
        {VIDEOS.map((v) => (
            <Composition key={v.id} id={v.id} component={v.component} durationInFrames={v.frames} fps={30} width={W} height={H} />
        ))}
    </>
)
