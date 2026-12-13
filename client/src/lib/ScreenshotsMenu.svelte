<script lang="ts">
    // Header dropdown: screenshot tools set up for POST /api/v2/direct (schema/frontend_direct_upload.md).
    // Each tool is a looping micro tutorial from tutorials/ (Remotion) plus one action.
    import { onMount } from 'svelte'
    import { page } from '$app/state'
    import { fade } from 'svelte/transition'
    import CopyTextButton from '$lib/CopyTextButton.svelte'

    type ToolId = 'sharex' | 'linux' | 'macos' | 'iphone'
    type Tool = {
        id: ToolId
        label: string
        /** what the video shows, for screen readers */
        description: string
        action: { kind: 'download'; href: string; label: string } | { kind: 'copy'; text: string; label: string }
        hint?: string
    }

    let open = $state(false)
    let current = $state<ToolId>('sharex')
    let root = $state<HTMLDivElement>()
    let trigger = $state<HTMLButtonElement>()
    let reducedMotion = $state(false)

    // Absolute even when VITE_API_ENDPOINT is empty (same origin), since it ends up in other apps.
    // The panel only renders after a click, so page.url.origin is always the browser's.
    const apiBase = $derived(new URL((import.meta.env.VITE_API_ENDPOINT ?? '').replace(/\/$/, '') + '/', page.url.origin))
    const directUrl = $derived(new URL('api/v2/direct', apiBase).toString())

    // grep/cut instead of jq so nothing extra needs installing; the reply is {"id","type","url","raw_url"}
    const tools: Tool[] = $derived([
        {
            id: 'sharex',
            label: 'ShareX',
            description: 'Download the ShareX config and open it, then click Yes to make femboyz.cloud your uploader. Under After capture tasks turn on Upload image to host. Press Ctrl + Print Screen and select an area. The link is copied.',
            action: { kind: 'download', href: new URL('api/v2/direct/sharex.sxcu', apiBase).toString(), label: 'Download ShareX config' }
        },
        {
            id: 'linux',
            label: 'Linux',
            description: 'Copy the command. In Settings, Keyboard, View and Customize Shortcuts, Custom Shortcuts, add a shortcut with the command and set it to Ctrl + Print (Print alone is taken). Press it, select an area and press Enter. The link is copied.',
            action: {
                kind: 'copy',
                label: 'Copy command',
                text: `sh -c 'flameshot gui --raw > /tmp/shot.png && [ -s /tmp/shot.png ] && curl -sF file=@/tmp/shot.png ${directUrl} | grep -o "\\"url\\":\\"[^\\"]*" | cut -d\\" -f4 | tr -d "\\n" | if [ -n "$WAYLAND_DISPLAY" ]; then wl-copy; else xclip -selection clipboard; fi'`
            },
            hint: 'Flameshot, curl, xclip or wl-copy'
        },
        {
            id: 'macos',
            label: 'macOS',
            description: 'Copy the command. In the Shortcuts app click plus, add a Run Shell Script action and paste the command into it. Click the info button, then Add Keyboard Shortcut, and press your keys, for example Control Shift 2. In Shortcuts Settings, Advanced, turn on Allow Running Scripts. Press the shortcut and select an area; the link is copied.',
            action: {
                kind: 'copy',
                label: 'Copy command',
                text: `rm -f /tmp/shot.png; screencapture -i /tmp/shot.png && curl -sF file=@/tmp/shot.png ${directUrl} | grep -o '"url":"[^"]*' | cut -d'"' -f4 | tr -d '\\n' | pbcopy`
            },
            // Run Shell Script refuses to run until this is on
            hint: 'Turn on Shortcuts → Settings → Advanced → Allow Running Scripts'
        },
        {
            id: 'iphone',
            label: 'iPhone',
            description: 'Copy the URL. In Shortcuts tap plus and add Take Screenshot, then Get Contents of URL with this URL; under Show More set Method to POST, Request Body to Form, and add a File field named file set to Screenshot. Add Get Dictionary Value for the key url, then Copy to Clipboard. Run it and tap Always Allow; the link is copied. Back Tap or the Action button can run it.',
            action: { kind: 'copy', label: 'Copy URL', text: directUrl }
        }
    ])

    const tool = $derived(tools.find((t) => t.id === current) ?? tools[0]!)
    const index = $derived(tools.findIndex((t) => t.id === current))

    onMount(() => {
        reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
        // start on the tab for this device
        const ua = navigator.userAgent
        if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) current = 'iphone'
        else if (/Mac OS X|Macintosh/.test(ua)) current = 'macos'
        else if (/Linux|X11|CrOS/.test(ua) && !/Android/.test(ua)) current = 'linux'
    })

    function close(focusTrigger = false) {
        open = false
        if (focusTrigger) trigger?.focus()
    }

    function onWindowPointerDown(event: PointerEvent) {
        if (open && root && !root.contains(event.target as Node)) close()
    }

    function onWindowKeydown(event: KeyboardEvent) {
        if (open && event.key === 'Escape') close(true)
    }

    function onTabKeydown(event: KeyboardEvent) {
        const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
        if (!step) return
        event.preventDefault()
        const next = tools[(index + step + tools.length) % tools.length]!
        current = next.id
        root?.querySelector<HTMLButtonElement>(`#screenshots-tab-${next.id}`)?.focus()
    }

    // close when the page changes underneath (e.g. back/forward)
    $effect(() => {
        void page.url.pathname
        open = false
    })
</script>

<svelte:window onpointerdown={onWindowPointerDown} onkeydown={onWindowKeydown} />

<div class="screenshots" bind:this={root}>
    <button
        bind:this={trigger}
        class="header-button"
        class:active={open}
        type="button"
        aria-label="Screenshots"
        aria-expanded={open}
        aria-controls="screenshots-panel"
        onclick={() => open = !open}
    >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 8V4.5A1.5 1.5 0 0 1 4.5 3H8" />
            <path d="M16 3h3.5A1.5 1.5 0 0 1 21 4.5V8" />
            <path d="M21 16v3.5a1.5 1.5 0 0 1-1.5 1.5H16" />
            <path d="M8 21H4.5A1.5 1.5 0 0 1 3 19.5V16" />
            <circle cx="12" cy="12" r="3.25" />
        </svg>
        <span>Screenshots</span>
    </button>

    {#if open}
        <div class="panel" id="screenshots-panel" role="region" aria-label="Screenshot uploaders" transition:fade={{ duration: 140 }}>
            <div class="tabs" role="tablist" aria-label="Screenshot tool" style:--count={tools.length} style:--index={index}>
                <span class="indicator" aria-hidden="true"></span>
                {#each tools as t (t.id)}
                    <button
                        id="screenshots-tab-{t.id}"
                        class="tab"
                        class:active={t.id === current}
                        type="button"
                        role="tab"
                        aria-selected={t.id === current}
                        aria-controls="screenshots-tabpanel"
                        tabindex={t.id === current ? 0 : -1}
                        onclick={() => current = t.id}
                        onkeydown={onTabKeydown}
                    >{t.label}</button>
                {/each}
            </div>

            <div class="tabpanel" id="screenshots-tabpanel" role="tabpanel" aria-labelledby="screenshots-tab-{tool.id}">
                {#key tool.id}
                    <!-- silent animation, described by aria-label -->
                    <!-- svelte-ignore a11y_media_has_caption -->
                    <video
                        class="tutorial"
                        src="/tutorials/{tool.id}.mp4"
                        poster="/tutorials/{tool.id}.jpg"
                        aria-label={tool.description}
                        autoplay={!reducedMotion}
                        controls={reducedMotion}
                        muted
                        loop
                        playsinline
                        preload="auto"
                        in:fade={{ duration: 160 }}
                    ></video>
                {/key}

                <div class="actions">
                    {#if tool.action.kind === 'download'}
                        <a class="fb-button download" href={tool.action.href} download>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" /></svg>
                            {tool.action.label}
                        </a>
                    {:else}
                        {#key tool.id}
                            <CopyTextButton text={tool.action.text} label={tool.action.label} />
                        {/key}
                    {/if}
                    {#if tool.hint}<span class="hint">{tool.hint}</span>{/if}
                </div>
            </div>
        </div>
    {/if}
</div>

<style>
    .screenshots {
        position: relative;
    }

    .header-button.active {
        color: #fff;
        border-color: #fff;
    }

    /* hangs under the header strip, right edge on the button */
    .panel {
        position: absolute;
        top: calc(100% + 0.75rem);
        right: 0;
        z-index: 60;
        width: min(28rem, calc(100vw - 3rem));
        box-sizing: border-box;
        padding: 0.75rem;
        background: #1b1a1a;
        border: 1px solid #5b5357;
        box-shadow: 0 1.5rem 3rem #0009;
    }

    /* same sliding pill as the Files / Link / Note switch */
    .tabs {
        position: relative;
        display: grid;
        grid-template-columns: repeat(var(--count), 1fr);
        padding: 4px;
        border: 1px solid #3b3538;
        background: #171515;
    }

    .indicator {
        position: absolute;
        top: 4px;
        bottom: 4px;
        left: 4px;
        width: calc((100% - 8px) / var(--count));
        background: var(--color-accent);
        transform: translateX(calc(var(--index) * 100%));
        transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .tab {
        position: relative;
        padding: 0.35rem 0;
        border: none;
        background: none;
        color: #8a8385;
        font: inherit;
        font-size: 0.8rem;
        cursor: pointer;
        transition: color 0.15s;
    }

    .tab:hover,
    .tab.active {
        color: #fff;
    }

    .tab:focus-visible {
        outline: 1px solid #fff;
        outline-offset: -1px;
    }

    .tabpanel {
        display: grid;
        gap: 0.75rem;
        margin-top: 0.75rem;
    }

    .tutorial {
        display: block;
        width: 100%;
        aspect-ratio: 960 / 600;
        background: #121111;
        border: 1px solid #3a3437;
    }

    /* the hint sits beside the button, or under it when there's no room */
    .actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem 0.75rem;
        min-height: 2.6rem;
    }

    .download {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.6rem 0.9rem;
        font-size: 0.88rem;
    }

    .download svg {
        width: 1.05rem;
        height: 1.05rem;
        fill: none;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    .hint {
        flex: 1 1 13rem;
        color: #8a8285;
        font-size: 0.78rem;
        line-height: 1.4;
    }

    /* the trigger is a small square here: span the whole header instead */
    @media (max-width: 42rem) {
        .screenshots {
            position: static;
        }

        .panel {
            left: 0;
            right: 0;
            width: auto;
            top: calc(100% + 0.5rem);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .indicator { transition: none; }
    }
</style>
