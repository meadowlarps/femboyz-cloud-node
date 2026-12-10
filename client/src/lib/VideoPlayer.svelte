<script lang="ts" module>
    // Iconoir, "solid transport" variant: playback icons solid, utilities regular.
    import playSvg from 'iconoir/icons/solid/play.svg?raw'
    import pauseSvg from 'iconoir/icons/solid/pause.svg?raw'
    import replaySvg from 'iconoir/icons/solid/refresh-circle.svg?raw'
    import soundHighSvg from 'iconoir/icons/solid/sound-high.svg?raw'
    import soundLowSvg from 'iconoir/icons/solid/sound-low.svg?raw'
    import soundOffSvg from 'iconoir/icons/solid/sound-off.svg?raw'
    import rewindSvg from 'iconoir/icons/solid/rewind.svg?raw'
    import forwardSvg from 'iconoir/icons/solid/forward.svg?raw'
    import expandSvg from 'iconoir/icons/regular/expand.svg?raw'
    import collapseSvg from 'iconoir/icons/regular/collapse.svg?raw'
    import pipSvg from 'iconoir/icons/regular/open-in-window.svg?raw'

    // Drop the fixed 24px size so the icon fills its box; hide it from assistive tech.
    const prepare = (svg: string) =>
        svg.replace(/\s(width|height)="24"/g, '').replace('<svg', '<svg aria-hidden="true" focusable="false"')

    const ICONS = {
        play: prepare(playSvg),
        pause: prepare(pauseSvg),
        replay: prepare(replaySvg),
        high: prepare(soundHighSvg),
        low: prepare(soundLowSvg),
        muted: prepare(soundOffSvg),
        back: prepare(rewindSvg),
        forward: prepare(forwardSvg),
        fullscreen: prepare(expandSvg),
        'exit-fullscreen': prepare(collapseSvg),
        pip: prepare(pipSvg)
    }
    type IconName = keyof typeof ICONS

    const VOLUME_KEY = 'fb-video-volume'
    const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2]
    const IDLE_MS = 2600
    const DOUBLE_TAP_MS = 280

    function formatTime(seconds: number): string {
        if (!Number.isFinite(seconds) || seconds < 0) seconds = 0
        const s = Math.floor(seconds % 60)
        const m = Math.floor(seconds / 60) % 60
        const h = Math.floor(seconds / 3600)
        const ss = s.toString().padStart(2, '0')
        return h > 0 ? `${h}:${m.toString().padStart(2, '0')}:${ss}` : `${m}:${ss}`
    }

    function readStoredVolume(): { volume: number; muted: boolean } | null {
        try {
            const raw = localStorage.getItem(VOLUME_KEY)
            if (!raw) return null
            const parsed = JSON.parse(raw) as { volume?: unknown; muted?: unknown }
            const volume = typeof parsed.volume === 'number' ? Math.min(1, Math.max(0, parsed.volume)) : 1
            return { volume, muted: parsed.muted === true }
        } catch {
            return null
        }
    }

    function storeVolume(volume: number, muted: boolean) {
        try {
            localStorage.setItem(VOLUME_KEY, JSON.stringify({ volume, muted }))
        } catch {
            // Private mode or blocked storage: the volume just isn't remembered.
        }
    }
</script>

<script lang="ts">
    import { onMount } from 'svelte'

    let {
        src,
        filename,
        active = true,
        preload = 'metadata'
    }: {
        src: string
        filename: string
        /** False while the player is an off-screen carousel slide: it pauses and leaves the tab order. */
        active?: boolean
        preload?: 'none' | 'metadata' | 'auto'
    } = $props()

    let root = $state<HTMLDivElement>()
    let video = $state<HTMLVideoElement>()
    let ambient = $state<HTMLCanvasElement>()
    let track = $state<HTMLDivElement>()
    let speedButton = $state<HTMLButtonElement>()

    let paused = $state(true)
    let ended = $state(false)
    let started = $state(false)
    let waiting = $state(false)
    let failed = $state(false)
    let currentTime = $state(0)
    let duration = $state(0)
    let buffered = $state<{ start: number; end: number }[]>([])
    let volume = $state(1)
    let muted = $state(false)
    let rate = $state(1)
    let fullscreen = $state(false)
    let pipSupported = $state(false)
    let pip = $state(false)

    let idle = $state(false)
    let hoveringControls = $state(false)
    let focusInControls = $state(false)
    let speedMenuOpen = $state(false)
    let scrubbing = $state(false)
    let hoverRatio = $state<number | null>(null)

    // Centre "bump" when play state changes, and the ±10 s ripple on either side.
    let flash = $state<{ id: number; icon: 'play' | 'pause' } | null>(null)
    let skip = $state<{ id: number; side: 'back' | 'forward'; amount: number } | null>(null)
    let flashId = 0

    const progress = $derived(duration > 0 ? Math.min(1, currentTime / duration) : 0)
    const controlsVisible = $derived(
        !started || paused || ended || failed || !idle || hoveringControls || focusInControls || speedMenuOpen || scrubbing
    )
    const volumeLevel = $derived(muted ? 0 : volume)
    const volumeIcon = $derived<IconName>(volumeLevel === 0 ? 'muted' : volumeLevel < 0.5 ? 'low' : 'high')
    const hoverTime = $derived(hoverRatio === null ? 0 : hoverRatio * duration)

    let idleTimer: ReturnType<typeof setTimeout> | undefined
    let tapTimer: ReturnType<typeof setTimeout> | undefined
    let skipTimer: ReturnType<typeof setTimeout> | undefined
    let lastTap = { time: 0, side: '' as 'back' | 'forward' | 'middle' | '' }

    onMount(() => {
        const stored = readStoredVolume()
        if (stored && video) {
            video.volume = stored.volume
            video.muted = stored.muted
        }
        pipSupported = typeof document !== 'undefined'
            && 'pictureInPictureEnabled' in document
            && document.pictureInPictureEnabled

        const onFullscreenChange = () => {
            fullscreen = document.fullscreenElement === root
        }
        document.addEventListener('fullscreenchange', onFullscreenChange)

        const v = video
        const onEnterPip = () => pip = true
        const onLeavePip = () => pip = false
        v?.addEventListener('enterpictureinpicture', onEnterPip)
        v?.addEventListener('leavepictureinpicture', onLeavePip)

        return () => {
            document.removeEventListener('fullscreenchange', onFullscreenChange)
            v?.removeEventListener('enterpictureinpicture', onEnterPip)
            v?.removeEventListener('leavepictureinpicture', onLeavePip)
            clearTimeout(idleTimer)
            clearTimeout(tapTimer)
            clearTimeout(skipTimer)
        }
    })

    $effect(() => {
        if (!active) {
            video?.pause()
            speedMenuOpen = false
        }
    })

    // Ambient glow: a tiny canvas copy of the current frame, blurred behind the video so the
    // letterbox picks up the colours of what's playing.
    $effect(() => {
        const v = video
        const canvas = ambient
        if (!v || !canvas || !active) return

        const ctx = canvas.getContext('2d', { alpha: false })
        if (!ctx) return

        let stopped = false
        let lastDraw = 0
        let frameHandle = 0
        const useFrameCallback = 'requestVideoFrameCallback' in v

        const draw = () => {
            if (v.readyState < 2) return
            try {
                ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
            } catch {
                // Decoding hiccup: try again on the next frame.
            }
        }

        const tick = (now: number) => {
            if (stopped) return
            if (now - lastDraw > 120) {
                draw()
                lastDraw = now
            }
            frameHandle = useFrameCallback
                ? v.requestVideoFrameCallback(tick)
                : requestAnimationFrame(tick)
        }

        const start = () => {
            if (useFrameCallback) frameHandle = v.requestVideoFrameCallback(tick)
            else frameHandle = requestAnimationFrame(tick)
        }
        const stop = () => {
            if (useFrameCallback) v.cancelVideoFrameCallback(frameHandle)
            else cancelAnimationFrame(frameHandle)
        }

        v.addEventListener('loadeddata', draw)
        v.addEventListener('seeked', draw)
        v.addEventListener('play', start)
        v.addEventListener('pause', stop)
        draw()
        if (!v.paused) start()

        return () => {
            stopped = true
            stop()
            v.removeEventListener('loadeddata', draw)
            v.removeEventListener('seeked', draw)
            v.removeEventListener('play', start)
            v.removeEventListener('pause', stop)
        }
    })

    function wake() {
        idle = false
        clearTimeout(idleTimer)
        idleTimer = setTimeout(() => idle = true, IDLE_MS)
    }

    function showFlash(icon: 'play' | 'pause') {
        flash = { id: ++flashId, icon }
    }

    async function togglePlay() {
        if (!video || failed) return
        if (video.paused || video.ended) {
            showFlash('play')
            try {
                await video.play()
            } catch {
                // Autoplay policies or a decode error; the error handler covers the latter.
            }
        } else {
            showFlash('pause')
            video.pause()
        }
        wake()
    }

    function seekTo(time: number) {
        if (!video || !duration) return
        video.currentTime = Math.min(duration, Math.max(0, time))
        currentTime = video.currentTime
    }

    function seekBy(amount: number) {
        if (!video || !duration) return
        seekTo(video.currentTime + amount)
        const side = amount < 0 ? 'back' : 'forward'
        const total = skip && skip.side === side ? skip.amount + Math.abs(amount) : Math.abs(amount)
        skip = { id: ++flashId, side, amount: total }
        clearTimeout(skipTimer)
        skipTimer = setTimeout(() => skip = null, 700)
        wake()
    }

    function setVolume(next: number) {
        if (!video) return
        video.volume = Math.min(1, Math.max(0, next))
        video.muted = video.volume === 0
    }

    function toggleMute() {
        if (!video) return
        if (video.muted || video.volume === 0) {
            video.muted = false
            if (video.volume === 0) video.volume = 0.5
        } else {
            video.muted = true
        }
    }

    function setRate(next: number) {
        if (!video) return
        video.playbackRate = next
        speedMenuOpen = false
        speedButton?.focus()
    }

    async function toggleFullscreen() {
        if (!root || !video) return
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen()
            } else if (root.requestFullscreen) {
                await root.requestFullscreen()
            } else {
                // iPhone Safari only lets the <video> itself go fullscreen (with native controls).
                const webkitVideo = video as HTMLVideoElement & { webkitEnterFullscreen?: () => void }
                webkitVideo.webkitEnterFullscreen?.()
            }
        } catch {
            // Fullscreen refused (iframe without allowfullscreen, etc.).
        }
    }

    async function togglePip() {
        if (!video) return
        try {
            if (document.pictureInPictureElement) await document.exitPictureInPicture()
            else await video.requestPictureInPicture()
        } catch {
            // Not allowed right now.
        }
    }

    function updateBuffered() {
        if (!video) return
        const ranges: { start: number; end: number }[] = []
        for (let i = 0; i < video.buffered.length; i++) {
            ranges.push({ start: video.buffered.start(i), end: video.buffered.end(i) })
        }
        buffered = ranges
    }

    // --- Scrubbing -------------------------------------------------------------------------

    function ratioFromEvent(event: PointerEvent): number {
        if (!track) return 0
        const rect = track.getBoundingClientRect()
        return Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    }

    let resumeAfterScrub = false

    function onTrackPointerDown(event: PointerEvent) {
        if (!video || !duration || event.button !== 0) return
        event.preventDefault()
        track?.setPointerCapture(event.pointerId)
        scrubbing = true
        resumeAfterScrub = !video.paused
        video.pause()
        hoverRatio = ratioFromEvent(event)
        seekTo(hoverRatio * duration)
    }

    function onTrackPointerMove(event: PointerEvent) {
        hoverRatio = ratioFromEvent(event)
        if (scrubbing) seekTo(hoverRatio * duration)
    }

    function onTrackPointerUp(event: PointerEvent) {
        if (!scrubbing) return
        scrubbing = false
        track?.releasePointerCapture(event.pointerId)
        if (event.pointerType !== 'mouse') hoverRatio = null
        if (resumeAfterScrub) video?.play().catch(() => {})
        wake()
    }

    function onTrackPointerLeave() {
        if (!scrubbing) hoverRatio = null
    }

    function onTrackKeydown(event: KeyboardEvent) {
        const steps: Record<string, number> = { ArrowLeft: -5, ArrowRight: 5, PageDown: -30, PageUp: 30 }
        if (event.key in steps) {
            event.preventDefault()
            event.stopPropagation()
            seekBy(steps[event.key]!)
        } else if (event.key === 'Home') {
            event.preventDefault()
            seekTo(0)
        } else if (event.key === 'End') {
            event.preventDefault()
            seekTo(duration)
        }
    }

    // --- Surface clicks / taps ---------------------------------------------------------------

    // Taps are handled on click (not pointerup) because the carousel swallows the click that
    // ends a swipe, so swiping to the next slide doesn't also play/pause.
    let lastPointerType = 'mouse'

    function onSurfaceClick(event: MouseEvent) {
        if (lastPointerType === 'mouse') {
            togglePlay()
            return
        }

        const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
        const x = (event.clientX - rect.left) / rect.width
        const side = x < 0.33 ? 'back' : x > 0.67 ? 'forward' : 'middle'
        const now = performance.now()

        if (now - lastTap.time < DOUBLE_TAP_MS && side === lastTap.side && side !== 'middle') {
            clearTimeout(tapTimer)
            seekBy(side === 'back' ? -10 : 10)
            lastTap = { time: now, side }
            return
        }
        lastTap = { time: now, side }

        clearTimeout(tapTimer)
        tapTimer = setTimeout(() => {
            // A single tap reveals the controls; tapping again while they're up plays/pauses.
            if (!started || controlsVisible) togglePlay()
            else wake()
        }, DOUBLE_TAP_MS)
    }

    function onSurfaceDblclick() {
        if (lastPointerType === 'mouse') toggleFullscreen()
    }

    // --- Keyboard ------------------------------------------------------------------------------

    // With nothing focused, shortcuts still reach the visible player (like YouTube's watch page).
    function onWindowKeydown(event: KeyboardEvent) {
        if (event.defaultPrevented || !root?.isConnected) return
        if (event.target !== document.body && event.target !== document.documentElement) return
        onKeydown(event, true)
    }

    function onKeydown(event: KeyboardEvent, fromWindow = false) {
        if (!active || event.ctrlKey || event.metaKey || event.altKey) return
        const target = fromWindow ? root! : event.target as HTMLElement
        if (target.closest('.vp-speed-menu')) return

        const key = event.key.toLowerCase()
        let handled = true

        if (key === ' ' || key === 'k') {
            // Space on a focused button should press that button, not toggle playback twice.
            if (key === ' ' && target.tagName === 'BUTTON') handled = false
            else togglePlay()
        } else if (key === 'j') seekBy(-10)
        else if (key === 'l') seekBy(10)
        else if (key === 'arrowleft' && target === root) seekBy(-5)
        else if (key === 'arrowright' && target === root) seekBy(5)
        else if (key === 'arrowup') setVolume(volumeLevel + 0.1)
        else if (key === 'arrowdown') setVolume(volumeLevel - 0.1)
        else if (key === 'm') toggleMute()
        else if (key === 'f') toggleFullscreen()
        else if (key === 'escape' && speedMenuOpen) speedMenuOpen = false
        else if (/^[0-9]$/.test(key) && duration) seekTo((Number(key) / 10) * duration)
        else handled = false

        if (handled) {
            event.preventDefault()
            event.stopPropagation()
            wake()
        }
    }

    function onFocusOut(event: FocusEvent) {
        const next = event.relatedTarget as Node | null
        if (!next || !root?.contains(next)) speedMenuOpen = false
    }
</script>

{#snippet icon(name: IconName)}
    <span class="vp-icon">{@html ICONS[name]}</span>
{/snippet}

<svelte:window onkeydown={onWindowKeydown} />

<!-- The region takes focus so the keyboard shortcuts work without first clicking a button. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
    bind:this={root}
    class="vp"
    class:fullscreen
    class:hide-cursor={!controlsVisible}
    class:show-controls={controlsVisible}
    role="region"
    aria-label={`Video player: ${filename}`}
    tabindex={active ? 0 : -1}
    onkeydown={(event) => onKeydown(event)}
    onpointermove={(event) => { if (event.pointerType === 'mouse') wake() }}
    onpointerleave={() => { idle = true; clearTimeout(idleTimer) }}
    onfocusout={onFocusOut}
>
    <canvas class="vp-ambient" bind:this={ambient} width="32" height="18" aria-hidden="true"></canvas>

    <!-- User uploads do not include caption resources in the upload schema. -->
    <!-- svelte-ignore a11y_media_has_caption -->
    <video
        bind:this={video}
        {src}
        {preload}
        playsinline
        tabindex="-1"
        aria-label={filename}
        bind:paused
        bind:ended
        bind:currentTime
        bind:duration
        bind:volume
        bind:muted
        bind:playbackRate={rate}
        onplay={() => { started = true; ended = false; wake() }}
        onwaiting={() => waiting = true}
        onplaying={() => waiting = false}
        oncanplay={() => waiting = false}
        onprogress={updateBuffered}
        onloadedmetadata={updateBuffered}
        onvolumechange={() => storeVolume(video?.volume ?? 1, video?.muted ?? false)}
        onerror={() => { failed = true; waiting = false }}
    >
        Your browser cannot play this video.
        <a href={src}>Open {filename}</a>
    </video>

    <!-- Pointer surface: click to play/pause, double-click for fullscreen, double-tap sides to skip. -->
    <div
        class="vp-surface"
        aria-hidden="true"
        onpointerdown={(event) => lastPointerType = event.pointerType}
        onclick={onSurfaceClick}
        ondblclick={onSurfaceDblclick}
    ></div>

    {#if skip}
        {#key skip.id}
            <div class="vp-skip {skip.side}" aria-hidden="true">
                <span class="vp-skip-icon">{@render icon(skip.side)}</span>
                <span>{skip.amount}s</span>
            </div>
        {/key}
    {/if}

    {#if flash && started}
        {#key flash.id}
            <div class="vp-flash" aria-hidden="true">{@render icon(flash.icon)}</div>
        {/key}
    {/if}

    {#if waiting && !paused && !failed}
        <div class="vp-spinner" aria-hidden="true"><span></span></div>
    {/if}

    {#if failed}
        <div class="vp-error" role="alert">
            <strong>This video can't be played here.</strong>
            <a class="fb-button fb-button-ghost" href={src} tabindex={active ? 0 : -1}>Open the file</a>
        </div>
    {:else if !started || ended}
        <button
            class="vp-big-play"
            class:replay={ended}
            data-no-drag
            type="button"
            tabindex={active ? 0 : -1}
            aria-label={ended ? `Replay ${filename}` : `Play ${filename}`}
            onclick={togglePlay}
        >
            <span class="vp-big-play-ring"></span>
            {@render icon(ended ? 'replay' : 'play')}
        </button>
    {/if}

    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
        class="vp-controls"
        data-no-drag
        inert={!active || undefined}
        onpointerenter={() => hoveringControls = true}
        onpointerleave={() => hoveringControls = false}
        onfocusin={() => focusInControls = true}
        onfocusout={(event) => {
            if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) focusInControls = false
        }}
    >
        <div
            class="vp-track"
            class:scrubbing
            bind:this={track}
            role="slider"
            tabindex="0"
            aria-label="Seek"
            aria-valuemin="0"
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
            onpointerdown={onTrackPointerDown}
            onpointermove={onTrackPointerMove}
            onpointerup={onTrackPointerUp}
            onpointercancel={onTrackPointerUp}
            onpointerleave={onTrackPointerLeave}
            onkeydown={onTrackKeydown}
        >
            <div class="vp-rail">
                {#each buffered as range, i (i)}
                    <div
                        class="vp-buffered"
                        style:left={`${duration ? (range.start / duration) * 100 : 0}%`}
                        style:width={`${duration ? ((range.end - range.start) / duration) * 100 : 0}%`}
                    ></div>
                {/each}
                {#if hoverRatio !== null}
                    <div class="vp-hover-fill" style:width={`${hoverRatio * 100}%`}></div>
                {/if}
                <div class="vp-fill" style:transform={`scaleX(${progress})`}></div>
            </div>
            <div class="vp-thumb" style:left={`${progress * 100}%`}></div>
            {#if hoverRatio !== null && duration > 0}
                <div class="vp-tooltip" style:left={`clamp(1.6rem, ${hoverRatio * 100}%, calc(100% - 1.6rem))`}>
                    {formatTime(hoverTime)}
                </div>
            {/if}
        </div>

        <div class="vp-bar">
            <button
                class="vp-btn vp-play"
                type="button"
                aria-label={paused || ended ? 'Play' : 'Pause'}
                title={paused || ended ? 'Play (k)' : 'Pause (k)'}
                onclick={togglePlay}
            >
                {@render icon(ended ? 'replay' : paused ? 'play' : 'pause')}
            </button>

            <div class="vp-volume">
                <button
                    class="vp-btn"
                    type="button"
                    aria-label={volumeLevel === 0 ? 'Unmute' : 'Mute'}
                    title={volumeLevel === 0 ? 'Unmute (m)' : 'Mute (m)'}
                    onclick={toggleMute}
                >
                    {@render icon(volumeIcon)}
                </button>
                <input
                    class="vp-volume-slider"
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    aria-label="Volume"
                    value={volumeLevel}
                    style:--level={`${volumeLevel * 100}%`}
                    oninput={(event) => setVolume(Number((event.currentTarget as HTMLInputElement).value))}
                />
            </div>

            <div class="vp-time" aria-hidden="true">
                <span class="vp-time-current">{formatTime(currentTime)}</span>
                <span class="vp-time-sep">/</span>
                <span class="vp-time-total">{formatTime(duration)}</span>
            </div>

            <div class="vp-spacer"></div>

            <div class="vp-speed">
                <button
                    bind:this={speedButton}
                    class="vp-btn vp-speed-btn"
                    class:changed={rate !== 1}
                    type="button"
                    aria-label={`Playback speed: ${rate}×`}
                    aria-haspopup="menu"
                    aria-expanded={speedMenuOpen}
                    title="Playback speed"
                    onclick={() => speedMenuOpen = !speedMenuOpen}
                >
                    {rate}×
                </button>
                {#if speedMenuOpen}
                    <div class="vp-speed-menu" role="menu" aria-label="Playback speed">
                        {#each SPEEDS as speed (speed)}
                            <button
                                type="button"
                                role="menuitemradio"
                                aria-checked={speed === rate}
                                class:selected={speed === rate}
                                onclick={() => setRate(speed)}
                            >
                                {speed === 1 ? 'Normal' : `${speed}×`}
                            </button>
                        {/each}
                    </div>
                {/if}
            </div>

            {#if pipSupported}
                <button
                    class="vp-btn"
                    class:on={pip}
                    type="button"
                    aria-label={pip ? 'Exit picture-in-picture' : 'Picture-in-picture'}
                    title="Picture-in-picture"
                    onclick={togglePip}
                >
                    {@render icon('pip')}
                </button>
            {/if}

            <button
                class="vp-btn"
                type="button"
                aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                title={fullscreen ? 'Exit fullscreen (f)' : 'Fullscreen (f)'}
                onclick={toggleFullscreen}
            >
                {@render icon(fullscreen ? 'exit-fullscreen' : 'fullscreen')}
            </button>
        </div>
    </div>
</div>

<style>
    .vp {
        --vp-accent: var(--color-accent, #c30f45);
        --vp-white: var(--color-fb-white, #fff0f3);
        --vp-ease: cubic-bezier(0.2, 0.8, 0.2, 1);
        position: absolute;
        inset: 0;
        overflow: hidden;
        background: #050405;
        color: var(--vp-white);
        isolation: isolate;
        user-select: none;
        -webkit-user-select: none;
    }

    .vp:focus-visible {
        outline: 2px solid var(--vp-accent);
        outline-offset: -2px;
    }

    .vp.hide-cursor {
        cursor: none;
    }

    .vp-ambient {
        position: absolute;
        inset: -15%;
        z-index: 0;
        width: 130%;
        height: 130%;
        filter: blur(48px) saturate(1.6) brightness(0.75);
        opacity: 0.7;
        pointer-events: none;
    }

    video {
        position: absolute;
        inset: 0;
        z-index: 1;
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
        background: transparent;
    }

    .vp-surface {
        position: absolute;
        inset: 0;
        z-index: 2;
        touch-action: manipulation;
    }

    /* --- Big play / replay ------------------------------------------------------------- */

    .vp-big-play {
        position: absolute;
        top: 50%;
        left: 50%;
        z-index: 4;
        display: grid;
        place-items: center;
        width: 5rem;
        height: 5rem;
        padding: 0;
        color: #fff;
        background: var(--vp-accent);
        border: 0;
        transform: translate(-50%, -50%);
        cursor: pointer;
        box-shadow: 0 0 0 0 rgb(195 15 69 / 0%), 0 1rem 3rem rgb(0 0 0 / 45%);
        transition: transform 0.35s var(--vp-ease), background-color 0.2s ease-out, color 0.2s ease-out, box-shadow 0.35s var(--vp-ease);
    }

    .vp-big-play .vp-icon {
        --vp-icon-size: 2.25rem;
    }

    .vp-big-play:hover,
    .vp-big-play:focus-visible {
        color: #060606;
        background: var(--vp-white);
        transform: translate(-50%, -50%) scale(1.08);
        box-shadow: 0 0 2.5rem rgb(255 61 119 / 55%), 0 1rem 3rem rgb(0 0 0 / 45%);
        outline: none;
    }

    .vp-big-play-ring {
        position: absolute;
        inset: 0;
        border: 2px solid rgb(195 15 69 / 80%);
        animation: vp-ring 2.4s var(--vp-ease) infinite;
        pointer-events: none;
    }

    @keyframes vp-ring {
        0% { transform: scale(1); opacity: 0.9; }
        70%, 100% { transform: scale(1.6); opacity: 0; }
    }

    /* --- Feedback overlays ---------------------------------------------------------------- */

    .vp-flash {
        position: absolute;
        top: 50%;
        left: 50%;
        z-index: 3;
        display: grid;
        place-items: center;
        width: 4.5rem;
        height: 4.5rem;
        margin: -2.25rem 0 0 -2.25rem;
        color: #fff;
        background: rgb(10 8 9 / 55%);
        backdrop-filter: blur(6px);
        border-radius: 50%;
        pointer-events: none;
        animation: vp-flash 0.6s var(--vp-ease) forwards;
    }

    .vp-flash .vp-icon {
        --vp-icon-size: 2rem;
    }

    @keyframes vp-flash {
        0% { transform: scale(0.6); opacity: 0; }
        25% { transform: scale(1); opacity: 1; }
        100% { transform: scale(1.45); opacity: 0; }
    }

    .vp-skip {
        position: absolute;
        top: 0;
        bottom: 0;
        z-index: 3;
        display: grid;
        place-content: center;
        justify-items: center;
        gap: 0.35rem;
        width: 38%;
        font-size: 0.9rem;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        pointer-events: none;
        animation: vp-skip 0.7s ease-out forwards;
    }

    .vp-skip.back {
        left: 0;
        background: radial-gradient(ellipse at 0% 50%, rgb(255 255 255 / 16%), transparent 70%);
    }

    .vp-skip.forward {
        right: 0;
        background: radial-gradient(ellipse at 100% 50%, rgb(255 255 255 / 16%), transparent 70%);
    }

    .vp-skip-icon .vp-icon {
        --vp-icon-size: 1.75rem;
    }

    @keyframes vp-skip {
        0% { opacity: 0; }
        15%, 60% { opacity: 1; }
        100% { opacity: 0; }
    }

    .vp-spinner {
        position: absolute;
        top: 50%;
        left: 50%;
        z-index: 3;
        width: 3rem;
        height: 3rem;
        margin: -1.5rem 0 0 -1.5rem;
        pointer-events: none;
    }

    .vp-spinner span {
        position: absolute;
        inset: 0;
        border: 3px solid rgb(255 255 255 / 15%);
        border-top-color: var(--vp-accent);
        border-radius: 50%;
        animation: vp-spin 0.8s linear infinite;
        filter: drop-shadow(0 0 6px rgb(195 15 69 / 70%));
    }

    @keyframes vp-spin {
        to { transform: rotate(360deg); }
    }

    .vp-error {
        position: absolute;
        inset: 0;
        z-index: 4;
        display: grid;
        place-content: center;
        justify-items: center;
        gap: 1rem;
        padding: 1rem;
        text-align: center;
        background: rgb(5 4 5 / 85%);
    }

    /* --- Control bar -------------------------------------------------------------------- */

    .vp-controls {
        position: absolute;
        right: 0;
        bottom: 0;
        left: 0;
        z-index: 5;
        padding: 3.5rem 0.75rem 0.5rem;
        background: linear-gradient(to top, rgb(5 4 5 / 92%) 0%, rgb(5 4 5 / 55%) 45%, transparent 100%);
        opacity: 0;
        transform: translateY(0.5rem);
        pointer-events: none;
        transition: opacity 0.3s ease, transform 0.35s var(--vp-ease);
    }

    .vp.show-controls .vp-controls {
        opacity: 1;
        transform: none;
        pointer-events: auto;
    }

    /* Seek track: a hairline rail with a thin white playhead. */
    .vp-track {
        position: relative;
        height: 1.1rem;
        margin: 0 0.35rem;
        cursor: pointer;
        touch-action: none;
        outline: none;
    }

    .vp-rail {
        position: absolute;
        top: 50%;
        right: 0;
        left: 0;
        height: 2px;
        overflow: hidden;
        background: rgb(255 255 255 / 20%);
        transform: translateY(-50%);
        transition: height 0.18s var(--vp-ease);
    }

    .vp-track:hover .vp-rail,
    .vp-track.scrubbing .vp-rail,
    .vp-track:focus-visible .vp-rail {
        height: 3px;
    }

    .vp-buffered,
    .vp-hover-fill {
        position: absolute;
        top: 0;
        bottom: 0;
        background: rgb(255 255 255 / 22%);
    }

    .vp-hover-fill {
        left: 0;
        background: rgb(255 240 243 / 22%);
    }

    .vp-fill {
        position: absolute;
        inset: 0;
        background: var(--vp-accent);
        transform-origin: left;
    }

    .vp-thumb {
        position: absolute;
        top: 50%;
        width: 2px;
        height: 10px;
        background: #fff;
        box-shadow: 0 0 4px rgb(0 0 0 / 60%);
        transform: translate(-50%, -50%);
        transition: height 0.18s var(--vp-ease);
        pointer-events: none;
    }

    .vp-track:hover .vp-thumb,
    .vp-track.scrubbing .vp-thumb,
    .vp-track:focus-visible .vp-thumb {
        height: 14px;
    }

    .vp-track:focus-visible {
        box-shadow: 0 0 0 2px var(--vp-accent);
    }

    .vp-tooltip {
        position: absolute;
        bottom: calc(100% + 0.35rem);
        padding: 0.2rem 0.45rem;
        color: #fff;
        background: rgb(12 10 11 / 72%);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        border: 1px solid rgb(255 255 255 / 10%);
        font-size: 0.72rem;
        font-weight: 500;
        font-variant-numeric: tabular-nums;
        letter-spacing: 0.02em;
        white-space: nowrap;
        transform: translateX(-50%);
        pointer-events: none;
        animation: vp-tooltip 0.15s ease-out;
    }

    @keyframes vp-tooltip {
        from { opacity: 0; transform: translate(-50%, 0.2rem); }
    }

    .vp-bar {
        display: flex;
        align-items: center;
        gap: 0.15rem;
        margin-top: 0.15rem;
    }

    .vp-btn {
        position: relative;
        display: grid;
        place-items: center;
        flex: none;
        width: 2.5rem;
        height: 2.5rem;
        padding: 0;
        color: var(--vp-white);
        background: transparent;
        border: 0;
        font: inherit;
        cursor: pointer;
        transition: color 0.15s ease, background-color 0.15s ease, transform 0.15s ease;
    }


    .vp-btn:hover,
    .vp-btn:focus-visible {
        color: #fff;
        background: rgb(255 255 255 / 10%);
        outline: none;
    }

    .vp-btn:focus-visible {
        box-shadow: inset 0 0 0 2px var(--vp-accent);
    }

    .vp-btn:active {
        transform: scale(0.88);
    }

    .vp-btn.on {
        color: var(--vp-accent);
    }

    /* Every icon sits in the same box; the stroke and fill come from the Iconoir SVG itself. */
    .vp-icon {
        display: block;
        width: var(--vp-icon-size, 1.375rem);
        height: var(--vp-icon-size, 1.375rem);
    }

    .vp-icon :global(svg) {
        display: block;
        width: 100%;
        height: 100%;
    }

    /* Volume: the slider slides out next to the speaker on hover/focus. */
    .vp-volume {
        display: flex;
        align-items: center;
    }

    .vp-volume-slider {
        --level: 100%;
        width: 0;
        height: 2.5rem;
        margin: 0;
        opacity: 0;
        appearance: none;
        background: transparent;
        cursor: pointer;
        transition: width 0.25s var(--vp-ease), opacity 0.2s ease, margin 0.25s var(--vp-ease);
    }

    .vp-volume:hover .vp-volume-slider,
    .vp-volume:focus-within .vp-volume-slider {
        width: 5rem;
        margin: 0 0.5rem 0 0.15rem;
        opacity: 1;
    }

    .vp-volume-slider::-webkit-slider-runnable-track {
        height: 2px;
        background: linear-gradient(90deg, var(--vp-white) var(--level), rgb(255 255 255 / 25%) var(--level));
    }

    .vp-volume-slider::-moz-range-track {
        height: 2px;
        background: linear-gradient(90deg, var(--vp-white) var(--level), rgb(255 255 255 / 25%) var(--level));
    }

    /* Same thin white stick as the seek bar's playhead. */
    .vp-volume-slider::-webkit-slider-thumb {
        width: 2px;
        height: 12px;
        margin-top: -5px;
        appearance: none;
        background: #fff;
        border: 0;
        border-radius: 0;
    }

    .vp-volume-slider::-moz-range-thumb {
        width: 2px;
        height: 12px;
        background: #fff;
        border: 0;
        border-radius: 0;
    }

    .vp-volume-slider:focus-visible::-webkit-slider-thumb {
        box-shadow: 0 0 0 3px var(--vp-accent);
    }

    .vp-volume-slider:focus-visible::-moz-range-thumb {
        box-shadow: 0 0 0 3px var(--vp-accent);
    }

    .vp-time {
        display: flex;
        gap: 0.3rem;
        padding: 0 0.5rem;
        font-size: 0.85rem;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .vp-time-current {
        font-weight: 700;
    }

    .vp-time-sep,
    .vp-time-total {
        color: rgb(255 240 243 / 60%);
    }

    .vp-spacer {
        flex: 1;
    }

    .vp-speed {
        position: relative;
    }

    .vp-speed-btn {
        width: auto;
        min-width: 2.5rem;
        padding: 0 0.35rem;
        font-size: 0.8125rem;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        letter-spacing: 0.01em;
    }

    .vp-speed-btn.changed {
        color: var(--vp-accent);
    }

    .vp-speed-menu {
        position: absolute;
        right: 0;
        bottom: calc(100% + 0.5rem);
        display: grid;
        min-width: 7rem;
        padding: 0.3rem;
        background: rgb(20 17 18 / 94%);
        backdrop-filter: blur(10px);
        border: 1px solid #3b3538;
        box-shadow: 0 1rem 2rem rgb(0 0 0 / 50%);
        animation: vp-menu 0.18s var(--vp-ease);
    }

    @keyframes vp-menu {
        from { opacity: 0; transform: translateY(0.4rem); }
    }

    .vp-speed-menu button {
        padding: 0.5rem 0.75rem;
        color: #c9c3c5;
        background: transparent;
        border: 0;
        border-left: 2px solid transparent;
        font: inherit;
        font-size: 0.85rem;
        text-align: left;
        cursor: pointer;
    }

    .vp-speed-menu button:hover,
    .vp-speed-menu button:focus-visible {
        color: #fff;
        background: #2e2b2c;
        outline: none;
    }

    .vp-speed-menu button.selected {
        color: #fff;
        background: rgb(195 15 69 / 18%);
        border-left-color: var(--vp-accent);
        font-weight: 700;
    }

    /* --- Small screens / touch ---------------------------------------------------------------- */

    @media (max-width: 36rem) {
        .vp-controls {
            padding: 2.5rem 0.35rem 0.25rem;
        }

        .vp-btn {
            width: 2.3rem;
            height: 2.3rem;
        }

        .vp-time {
            padding: 0 0.25rem;
            font-size: 0.78rem;
        }

        .vp-big-play {
            width: 4rem;
            height: 4rem;
        }
    }

    @media (hover: none) {
        /* Phones control volume with hardware buttons (iOS ignores video.volume anyway). */
        .vp-volume-slider {
            display: none;
        }

        .vp-rail {
            height: 3px;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .vp-big-play-ring,
        .vp-flash,
        .vp-skip,
        .vp-tooltip {
            animation: none;
        }

        .vp-flash {
            display: none;
        }

        .vp-controls,
        .vp-rail,
        .vp-thumb,
        .vp-volume-slider {
            transition: none;
        }
    }
</style>
