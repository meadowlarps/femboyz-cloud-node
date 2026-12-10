<!--
    The playlist: one deck (waveform seek bar, transport, volume) driving a single hidden <audio>,
    and the track list under it. Tracks play through in order; clicking a row plays it, clicking
    the playing row pauses. Hooked into the Media Session so OS media keys and lock screens work.
-->
<script lang="ts">
    import { onMount, tick } from 'svelte'
    import { fade } from 'svelte/transition'
    import { fileDownloadUrl, type FileData } from '$lib/upload/downloader'
    import playSvg from 'iconoir/icons/solid/play.svg?raw'
    import pauseSvg from 'iconoir/icons/solid/pause.svg?raw'
    import prevSvg from 'iconoir/icons/solid/skip-prev.svg?raw'
    import nextSvg from 'iconoir/icons/solid/skip-next.svg?raw'
    import soundHighSvg from 'iconoir/icons/solid/sound-high.svg?raw'
    import soundLowSvg from 'iconoir/icons/solid/sound-low.svg?raw'
    import soundOffSvg from 'iconoir/icons/solid/sound-off.svg?raw'
    import downloadSvg from 'iconoir/icons/regular/download.svg?raw'
    import { formatFileSize } from '$lib/upload/uploader'
    import { formatTime, splitTrackName } from '$lib/upload/audio'
    import { loadWaveform } from '$lib/upload/waveform'
    import Waveform from './Waveform.svelte'

    let { uploadId, files, title = '' }: { uploadId: string, files: FileData[], title?: string } = $props()

    const VOLUME_KEY = 'fb-player-volume'

    let audio = $state<HTMLAudioElement>()
    let index = $state(0)
    let paused = $state(true)
    let currentTime = $state(0)
    let duration = $state(Number.NaN)
    let volume = $state(1)
    let muted = $state(false)
    let waiting = $state(false)
    let failed = $state(false)
    let started = $state(false)
    let peaks = $state<Float32Array | null>(null)

    const track = $derived(files[Math.min(index, files.length - 1)])
    const trackName = $derived(splitTrackName(track.filename, track.mime))
    const multiple = $derived(files.length > 1)
    const shownVolume = $derived(muted ? 0 : volume)
    const volumeSvg = $derived(shownVolume === 0 ? soundOffSvg : shownVolume <= 0.5 ? soundLowSvg : soundHighSvg)
    // for screen readers only; on screen only a failure is spelled out
    const status = $derived(failed ? "Can't play this track" : !paused && waiting ? 'Buffering' : '')

    const pad = (n: number) => String(n).padStart(2, '0')

    onMount(() => {
        try {
            const saved = Number(localStorage.getItem(VOLUME_KEY))
            if (localStorage.getItem(VOLUME_KEY) !== null && saved >= 0 && saved <= 1) volume = saved
        } catch { /* storage blocked: keep the default */ }

        const session = 'mediaSession' in navigator ? navigator.mediaSession : null
        const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
            ['play', () => play()],
            ['pause', () => audio?.pause()],
            ['previoustrack', () => previous()],
            ['nexttrack', () => next()],
            ['seekbackward', (d) => seek(currentTime - (d.seekOffset ?? 10))],
            ['seekforward', (d) => seek(currentTime + (d.seekOffset ?? 10))],
            ['seekto', (d) => { if (d.seekTime !== undefined) seek(d.seekTime) }],
        ]
        for (const [action, handler] of handlers) {
            try { session?.setActionHandler(action, handler) } catch { /* unsupported action */ }
        }

        return () => {
            for (const [action] of handlers) {
                try { session?.setActionHandler(action, null) } catch { /* unsupported action */ }
            }
            if (session) session.metadata = null
        }
    })

    $effect(() => {
        if (!('mediaSession' in navigator) || !started) return
        navigator.mediaSession.metadata = new MediaMetadata({
            title: trackName.name,
            album: title,
            artist: location.hostname,
        })
    })

    $effect(() => {
        if (!('mediaSession' in navigator) || !started) return
        navigator.mediaSession.playbackState = paused ? 'paused' : 'playing'
    })

    $effect(() => {
        if (!('mediaSession' in navigator) || !Number.isFinite(duration) || duration <= 0) return
        try {
            navigator.mediaSession.setPositionState({ duration, position: Math.min(currentTime, duration), playbackRate: 1 })
        } catch { /* older browsers */ }
    })

    // the current track's waveform; the placeholder shows until (or unless) it's ready
    $effect(() => {
        const fileIndex = track.index
        let current = true
        peaks = null
        void loadWaveform(uploadId, fileIndex).then((result) => {
            if (current) peaks = result
        })
        return () => { current = false }
    })

    $effect(() => {
        const v = volume
        try { localStorage.setItem(VOLUME_KEY, String(v)) } catch { /* storage blocked */ }
    })

    function play() {
        if (!audio) return
        started = true
        audio.play().catch((err: unknown) => {
            // a newer load or pause() interrupting play() isn't a failure
            if (err instanceof DOMException && err.name === 'AbortError') return
            console.warn('Playback failed:', err)
            failed = true
        })
    }

    function toggle() {
        if (paused) play()
        else audio?.pause()
    }

    async function select(i: number, autoplay: boolean) {
        if (i < 0 || i >= files.length) return
        if (i !== index) {
            index = i
            currentTime = 0
            failed = false
            waiting = false
            await tick()
        }
        if (autoplay) play()
    }

    function previous() {
        if (currentTime > 3 || index === 0) seek(0)
        else void select(index - 1, !paused)
    }

    function next() {
        if (index < files.length - 1) void select(index + 1, !paused)
    }

    function seek(time: number) {
        if (!Number.isFinite(duration)) return
        currentTime = Math.min(duration, Math.max(0, time))
    }

    function onTrackClick(i: number) {
        if (i === index) toggle()
        else void select(i, true)
    }

    function onEnded() {
        if (index < files.length - 1) void select(index + 1, true)
    }

    function onVolumeInput(event: Event) {
        volume = Number((event.currentTarget as HTMLInputElement).value)
        muted = volume === 0
    }

    function toggleMute() {
        muted = !muted
        if (!muted && volume === 0) volume = 0.5
    }
</script>

{#snippet icon(svg: string)}
    <span class="icon" aria-hidden="true">{@html svg}</span>
{/snippet}

<div class="player" transition:fade>
    <audio
        bind:this={audio}
        src={track.url}
        preload="metadata"
        bind:paused
        bind:currentTime
        bind:duration
        bind:volume
        bind:muted
        onended={onEnded}
        onwaiting={() => waiting = true}
        onplaying={() => waiting = false}
        oncanplay={() => waiting = false}
        onerror={() => { if (started) failed = true }}
    ></audio>

    <section class="deck" aria-label="Player">
        <span class="visually-hidden" aria-live="polite">{status}</span>

        <div class="deck-title">
            {#key index}
                <h2 class="deck-name" in:fade={{ duration: 180 }}>{trackName.name}</h2>
            {/key}
        </div>

        {#if failed}
            <p class="deck-error">Can't play this track.</p>
        {/if}

        <Waveform
            {peaks}
            {currentTime}
            {duration}
            onseek={seek}
            ontoggle={toggle}
        />

        <div class="deck-controls">
            <div class="transport">
                {#if multiple}
                    <button class="ctl" type="button" onclick={previous} aria-label="Previous track">
                        {@render icon(prevSvg)}
                    </button>
                {/if}
                <button class="ctl play" type="button" onclick={toggle} aria-label={paused ? 'Play' : 'Pause'}>
                    {@render icon(paused ? playSvg : pauseSvg)}
                </button>
                {#if multiple}
                    <button class="ctl" type="button" onclick={next} disabled={index === files.length - 1} aria-label="Next track">
                        {@render icon(nextSvg)}
                    </button>
                {/if}
            </div>

            <div class="time" aria-hidden="true">
                <span class="time-now">{formatTime(currentTime)}</span>
                <span class="time-sep">/</span>
                <span class="time-total">{formatTime(duration)}</span>
            </div>

            <div class="volume">
                <button class="ctl ctl-quiet" type="button" onclick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>
                    {@render icon(volumeSvg)}
                </button>
                <input
                    class="volume-slider"
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={shownVolume}
                    style:--v={shownVolume}
                    oninput={onVolumeInput}
                    aria-label="Volume"
                />
            </div>
        </div>
    </section>

    <ol class="track-list">
        {#each files as file, i (file.index)}
            {@const active = i === index}
            <li class="track" class:active class:playing={active && !paused}>
                <button
                    class="track-main"
                    type="button"
                    onclick={() => onTrackClick(i)}
                    aria-current={active ? 'true' : undefined}
                    aria-label={`${active && !paused ? 'Pause' : 'Play'} ${file.filename}`}
                >
                    <span class="track-index" aria-hidden="true">
                        <span class="num">{pad(i + 1)}</span>
                        <span class="eq"><i></i><i></i><i></i><i></i></span>
                        <span class="hover-icon">{@render icon(active && !paused ? pauseSvg : playSvg)}</span>
                    </span>
                    <span class="track-info">
                        <span class="track-name">{file.filename}</span>
                        <span class="track-meta">
                            {formatFileSize(file.size)}{#if active && Number.isFinite(duration)}<span class="dot">·</span>{formatTime(duration)}{/if}
                        </span>
                    </span>
                </button>
                <div class="track-actions">
                    {#if file.stat_dl > 0}
                        <span class="dl-count" title="{file.stat_dl} {file.stat_dl === 1 ? 'download' : 'downloads'}">
                            {@render icon(downloadSvg)}
                            {file.stat_dl}
                        </span>
                    {/if}
                    <a class="dl-btn" href={fileDownloadUrl(file)} download={file.filename} title="Download" aria-label={`Download ${file.filename}`}>
                        {@render icon(downloadSvg)}
                    </a>
                </div>
            </li>
        {/each}
    </ol>
</div>

<style>
    .player {
        display: grid;
        gap: 1rem;
        min-width: 0;
        --mono: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
    }

    audio {
        display: none;
    }

    .visually-hidden {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
    }

    /* Deck */
    .deck {
        display: grid;
        gap: 0.75rem;
        padding: 1rem 1rem 0.75rem;
        background: #181415;
        border: 1px solid #332e30;
    }

    .deck-title {
        display: flex;
        align-items: baseline;
        gap: 0.6rem;
        min-width: 0;
    }

    .deck-name {
        margin: 0;
        min-width: 0;
        font-size: 1.3rem;
        line-height: 1.25;
        font-weight: 700;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }


    .deck-error {
        margin: -0.25rem 0 0;
        font-size: 0.85rem;
        color: #ff6b8f;
    }

    /* Controls */
    .deck-controls {
        display: grid;
        grid-template-columns: auto 1fr auto;
        align-items: center;
        gap: 0.9rem;
    }

    .transport {
        display: flex;
        align-items: center;
        gap: 0.35rem;
    }

    .ctl {
        display: grid;
        place-items: center;
        width: 2.25rem;
        height: 2.25rem;
        padding: 0;
        color: #c9c3c5;
        background: transparent;
        border: 1px solid #3b3538;
        cursor: pointer;
        transition: color 0.15s ease-out, border-color 0.15s ease-out, background-color 0.15s ease-out;
    }

    .ctl:hover:not(:disabled),
    .ctl:focus-visible {
        color: var(--color-accent);
        border-color: var(--color-accent);
    }

    .ctl:disabled {
        opacity: 0.35;
        cursor: default;
    }

    .ctl:focus-visible {
        outline: 2px solid var(--color-accent);
        outline-offset: 2px;
    }

    .ctl.play {
        color: #fff;
        background: var(--color-accent);
        border-color: var(--color-accent);
    }

    .ctl.play:hover,
    .ctl.play:focus-visible {
        color: #060606;
        background: #fff8fa;
        border-color: #fff8fa;
    }

    .ctl-quiet {
        border-color: transparent;
    }

    .icon {
        display: block;
        width: 1.25rem;
        height: 1.25rem;
        flex-shrink: 0;
    }

    .icon :global(svg) {
        display: block;
        width: 100%;
        height: 100%;
    }

    .time {
        display: flex;
        align-items: baseline;
        gap: 0.4rem;
        font: 700 0.95rem/1 var(--mono);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .time-now {
        color: #f4f4f4;
    }

    .time-sep,
    .time-total {
        color: #6a6468;
    }

    .volume {
        display: flex;
        align-items: center;
        gap: 0.25rem;
    }

    .volume-slider {
        appearance: none;
        -webkit-appearance: none;
        width: 6rem;
        height: 1.5rem;
        margin: 0;
        background: transparent;
        cursor: pointer;
    }

    .volume-slider::-webkit-slider-runnable-track {
        height: 2px;
        background: linear-gradient(to right, var(--color-accent) calc(var(--v) * 100%), #3b3538 0);
    }

    .volume-slider::-moz-range-track {
        height: 2px;
        background: linear-gradient(to right, var(--color-accent) calc(var(--v) * 100%), #3b3538 0);
    }

    .volume-slider::-webkit-slider-thumb {
        -webkit-appearance: none;
        width: 3px;
        height: 14px;
        margin-top: -6px;
        background: #fff0f3;
        border: none;
        border-radius: 0;
    }

    .volume-slider::-moz-range-thumb {
        width: 3px;
        height: 14px;
        background: #fff0f3;
        border: none;
        border-radius: 0;
    }

    .volume-slider:focus-visible {
        outline: 2px solid var(--color-accent);
        outline-offset: 2px;
    }

    /* touch devices set volume with their own buttons; iOS ignores element volume anyway */
    @media (pointer: coarse) {
        .volume-slider {
            display: none;
        }
    }

    /* Track list */
    .track-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.4rem;
    }

    .track {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding-right: 0.75rem;
        background: transparent;
        border: 1px solid #332e30;
        transition: border-color 0.2s ease-out;
    }

    .track:hover {
        border-color: #4a4245;
    }

    .track.active {
        border-color: #5a1a2e;
    }

    .track-main {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.7rem 0 0.7rem 0.75rem;
        color: inherit;
        background: none;
        border: none;
        font: inherit;
        text-align: left;
        cursor: pointer;
    }

    .track-main:focus-visible {
        outline: 2px solid var(--color-accent);
        outline-offset: -2px;
    }

    .track-index {
        display: grid;
        place-items: center;
        flex-shrink: 0;
        width: 2rem;
        height: 2rem;
        color: #6a6468;
        font: 700 0.85rem/1 var(--mono);
        font-variant-numeric: tabular-nums;
    }

    .track-index > span {
        grid-area: 1 / 1;
    }

    .eq,
    .hover-icon {
        visibility: hidden;
        color: var(--color-accent);
    }

    .track.active .num {
        visibility: hidden;
    }

    .track.active .eq {
        visibility: visible;
    }

    .track-main:hover .num,
    .track-main:hover .eq,
    .track-main:focus-visible .num,
    .track-main:focus-visible .eq {
        visibility: hidden;
    }

    .track-main:hover .hover-icon,
    .track-main:focus-visible .hover-icon {
        visibility: visible;
    }

    .eq {
        display: flex;
        align-items: flex-end;
        gap: 2px;
        height: 14px;
    }

    .eq i {
        width: 3px;
        height: 30%;
        background: var(--color-accent);
    }

    .eq i:nth-child(2) { height: 70%; }
    .eq i:nth-child(3) { height: 45%; }
    .eq i:nth-child(4) { height: 85%; }

    .track.playing .eq i {
        animation: eq 0.9s steps(4, jump-none) infinite alternate;
    }

    .track.playing .eq i:nth-child(2) { animation-duration: 0.7s; animation-delay: -0.3s; }
    .track.playing .eq i:nth-child(3) { animation-duration: 1.1s; animation-delay: -0.5s; }
    .track.playing .eq i:nth-child(4) { animation-duration: 0.8s; animation-delay: -0.2s; }

    @keyframes eq {
        from { height: 15%; }
        to { height: 100%; }
    }

    .track-info {
        flex: 1;
        min-width: 0;
        display: grid;
        gap: 0.2rem;
    }

    .track-name {
        font-weight: 600;
        overflow-wrap: anywhere;
    }

    .track.active .track-name {
        color: #fff0f3;
    }

    .track-meta {
        font-size: 0.82rem;
        color: #8a8385;
        font-variant-numeric: tabular-nums;
    }

    .dot {
        margin: 0 0.4em;
    }

    .track-actions {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        flex-shrink: 0;
    }

    .dl-count {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        font-size: 0.82rem;
        color: #6a6468;
        white-space: nowrap;
    }

    .dl-count .icon {
        width: 1em;
        height: 1em;
    }

    .dl-btn {
        display: grid;
        place-items: center;
        width: 2.25rem;
        height: 2.25rem;
        font-size: 1.1rem;
        color: var(--color-accent);
        transition: color 0.15s ease-out, background-color 0.15s ease-out;
    }

    .dl-btn:hover,
    .dl-btn:focus-visible {
        color: #fff;
        background: #3a1d27;
    }

    .dl-btn:focus-visible {
        outline: 2px solid var(--color-accent);
        outline-offset: 2px;
    }

    @media (max-width: 36rem) {
        .deck {
            padding: 0.85rem 0.75rem 0.65rem;
        }

        .deck-controls {
            gap: 0.6rem;
        }

        .time {
            font-size: 0.85rem;
            justify-content: center;
        }

        .time-sep,
        .time-total {
            display: none;
        }

        .dl-count {
            display: none;
        }

        .track-main {
            gap: 0.5rem;
            padding-left: 0.5rem;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .track.playing .eq i {
            animation: none;
        }
    }
</style>
