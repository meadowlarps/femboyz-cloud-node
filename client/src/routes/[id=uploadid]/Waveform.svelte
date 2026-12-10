<!--
    The player's seek bar: the track's waveform as thin bars over a fainter reflection, crimson up to
    the playhead and grey after it; hovering tints the stretch a click would skip. Click or drag to
    seek; it's a keyboard slider too. Without peaks (still loading, too big, couldn't decode) it draws
    a flat row of bars, which seeks the same.
-->
<script lang="ts">
    import { onMount } from 'svelte'
    import { prefersReducedMotion } from 'svelte/motion'
    import { formatTime } from '$lib/upload/audio'

    interface Props {
        /** loudness points in 0..1, or null for the flat placeholder */
        peaks: Float32Array | null
        currentTime: number
        duration: number
        onseek: (time: number) => void
        ontoggle: () => void
    }

    let { peaks, currentTime, duration, onseek, ontoggle }: Props = $props()

    let root: HTMLDivElement
    let canvas: HTMLCanvasElement
    let hoverFrac = $state<number | null>(null)
    let dragFrac = $state<number | null>(null)

    const seekable = $derived(Number.isFinite(duration) && duration > 0)
    const progress = $derived(seekable ? Math.min(1, Math.max(0, currentTime / duration)) : 0)
    const shown = $derived(dragFrac ?? progress)
    const tipFrac = $derived(seekable ? dragFrac ?? hoverFrac : null)

    const BAR = 2
    const GAP = 1
    /** the bars take this share of the height above the baseline; the reflection gets the rest */
    const TOP = 0.7
    const FLAT = 0.06
    const GROW_S = 0.45

    const UNPLAYED = '#5a5255'
    const UNPLAYED_REFLECT = 'rgba(90,82,85,0.35)'
    const PLAYED = '#c30f45'
    const PLAYED_REFLECT = 'rgba(195,15,69,0.4)'
    const HOVER = '#8a2848'
    const HOVER_REFLECT = 'rgba(138,40,72,0.4)'

    let redraw = () => {}

    $effect(() => {
        void [shown, tipFrac]
        redraw()
    })

    onMount(() => {
        const ctx = canvas.getContext('2d')
        if (!ctx) return

        let w = 0
        let h = 0
        let dpr = 1
        let heights = new Float32Array(0)
        let heightsFor: Float32Array | null | undefined
        let grow = 1
        let growStart = 0
        let raf = 0

        // one height per bar: the loudest point it covers
        const measure = () => {
            const count = Math.max(1, Math.floor((w + GAP) / (BAR + GAP)))
            heights = new Float32Array(count)
            const source = peaks
            for (let i = 0; i < count; i++) {
                if (!source) {
                    heights[i] = FLAT
                    continue
                }
                const from = Math.floor((i / count) * source.length)
                const to = Math.max(from + 1, Math.floor(((i + 1) / count) * source.length))
                let m = 0
                for (let p = from; p < to; p++) if (source[p] > m) m = source[p]
                heights[i] = Math.max(FLAT, m ** 0.9)
            }
            heightsFor = source
        }

        const bars = (top: string, reflect: string) => {
            const base = Math.round(h * TOP)
            const below = h - base - 1
            ctx.fillStyle = top
            for (let i = 0; i < heights.length; i++) {
                const bh = Math.max(1, Math.round(heights[i] * grow * base))
                ctx.fillRect(i * (BAR + GAP), base - bh, BAR, bh)
            }
            ctx.fillStyle = reflect
            for (let i = 0; i < heights.length; i++) {
                const bh = Math.max(1, Math.round(heights[i] * grow * below))
                ctx.fillRect(i * (BAR + GAP), base + 1, BAR, bh)
            }
        }

        const clipped = (from: number, to: number, top: string, reflect: string) => {
            if (to <= from) return
            ctx.save()
            ctx.beginPath()
            ctx.rect(from, 0, to - from, h)
            ctx.clip()
            bars(top, reflect)
            ctx.restore()
        }

        const draw = () => {
            if (heightsFor !== peaks) {
                const arriving = heightsFor === null && peaks !== null
                measure()
                if (arriving && !prefersReducedMotion.current) {
                    grow = 0
                    growStart = performance.now()
                }
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.clearRect(0, 0, w, h)
            const playX = shown * w
            bars(UNPLAYED, UNPLAYED_REFLECT)
            if (tipFrac !== null) {
                const tipX = tipFrac * w
                clipped(Math.min(playX, tipX), Math.max(playX, tipX), HOVER, HOVER_REFLECT)
            }
            clipped(0, playX, PLAYED, PLAYED_REFLECT)
        }

        const frame = (now: number) => {
            raf = 0
            if (grow < 1) {
                const k = Math.min(1, (now - growStart) / 1000 / GROW_S)
                grow = 1 - (1 - k) ** 3
            }
            draw()
            if (grow < 1) raf = requestAnimationFrame(frame)
        }

        redraw = () => {
            if (!raf) raf = requestAnimationFrame(frame)
        }

        const resize = () => {
            w = root.clientWidth
            h = root.clientHeight
            dpr = window.devicePixelRatio || 1
            canvas.width = Math.round(w * dpr)
            canvas.height = Math.round(h * dpr)
            heightsFor = undefined
            measure()
            redraw()
        }

        const observer = new ResizeObserver(resize)
        observer.observe(root)
        resize()

        return () => {
            observer.disconnect()
            cancelAnimationFrame(raf)
            redraw = () => {}
        }
    })

    // peaks arriving (or the track changing) redraws too
    $effect(() => {
        void peaks
        redraw()
    })

    function fracAt(event: PointerEvent) {
        const rect = root.getBoundingClientRect()
        return Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    }

    function onpointerdown(event: PointerEvent) {
        if (!seekable || event.button !== 0) return
        root.setPointerCapture(event.pointerId)
        dragFrac = fracAt(event)
    }

    function onpointermove(event: PointerEvent) {
        const f = fracAt(event)
        if (dragFrac !== null) dragFrac = f
        if (event.pointerType === 'mouse') hoverFrac = f
    }

    function onpointerup() {
        if (dragFrac === null) return
        onseek(dragFrac * duration)
        dragFrac = null
    }

    function onkeydown(event: KeyboardEvent) {
        if (event.key === ' ' || event.key === 'k') {
            event.preventDefault()
            ontoggle()
            return
        }
        if (!seekable) return
        const steps: Record<string, number> = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 }
        let to: number | null = null
        if (event.key in steps) to = currentTime + steps[event.key]
        else if (event.key === 'Home') to = 0
        else if (event.key === 'End') to = duration
        if (to === null) return
        event.preventDefault()
        onseek(Math.min(duration, Math.max(0, to)))
    }
</script>

<div
    bind:this={root}
    class="waveform"
    class:seekable
    class:dragging={dragFrac !== null}
    role="slider"
    tabindex="0"
    aria-label="Seek"
    aria-valuemin={0}
    aria-valuemax={seekable ? Math.round(duration) : 0}
    aria-valuenow={seekable ? Math.round(currentTime) : 0}
    aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
    aria-disabled={!seekable}
    {onpointerdown}
    {onpointermove}
    {onpointerup}
    onpointercancel={() => dragFrac = null}
    onpointerleave={() => hoverFrac = null}
    {onkeydown}
>
    <canvas bind:this={canvas} aria-hidden="true"></canvas>
    {#if tipFrac !== null}
        <span class="tip" style:--x={tipFrac}>{formatTime(tipFrac * duration)}</span>
    {/if}
</div>

<style>
    .waveform {
        position: relative;
        height: 72px;
        touch-action: pan-y;
        user-select: none;
        -webkit-user-select: none;
    }

    .waveform.seekable {
        cursor: pointer;
    }

    .waveform.dragging {
        cursor: grabbing;
    }

    .waveform:focus-visible {
        outline: 2px solid var(--color-accent);
        outline-offset: 4px;
    }

    canvas {
        display: block;
        width: 100%;
        height: 100%;
    }

    .tip {
        position: absolute;
        top: 0;
        left: clamp(1.75rem, calc(var(--x) * 100%), calc(100% - 1.75rem));
        transform: translateX(-50%);
        padding: 0.2rem 0.4rem;
        background: #fff8fa;
        color: #060606;
        font: 700 0.75rem/1 ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
        font-variant-numeric: tabular-nums;
        pointer-events: none;
        white-space: nowrap;
    }
</style>
