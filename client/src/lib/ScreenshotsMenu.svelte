<script lang="ts">
    // Header dropdown: screenshot tools set up for POST /api/v2/direct (schema/frontend_direct_upload.md)
    import { page } from '$app/state'
    import { slide } from 'svelte/transition'
    import CopyTextButton from '$lib/CopyTextButton.svelte'

    type Step = { text: string; code?: string; copyLabel?: string }
    type Uploader = { id: string; name: string; platforms: string; oneClick?: boolean; steps: Step[] }

    let open = $state(false)
    let expanded = $state<string | null>('sharex')
    let root = $state<HTMLDivElement>()
    let trigger = $state<HTMLButtonElement>()

    // Absolute even when VITE_API_ENDPOINT is empty (same origin), since it ends up in other apps.
    // The panel only renders after a click, so page.url.origin is always the browser's.
    const apiBase = $derived(new URL((import.meta.env.VITE_API_ENDPOINT ?? '').replace(/\/$/, '') + '/', page.url.origin))
    const directUrl = $derived(new URL('api/v2/direct', apiBase).toString())
    const sxcuUrl = $derived(new URL('api/v2/direct/sharex.sxcu', apiBase).toString())

    const uploaders: Uploader[] = $derived([
        {
            id: 'sharex',
            name: 'ShareX',
            platforms: 'Windows',
            oneClick: true,
            steps: [
                { text: 'Open the downloaded file. ShareX 15 or newer adds femboyz.cloud as a custom uploader.' },
                { text: 'If it asks, make it your image and file uploader. Otherwise pick it under Destinations → Image uploader → Custom image uploader.' },
                { text: 'Or import it by URL: Destinations → Custom uploader settings → Import → From URL.', code: sxcuUrl, copyLabel: 'Copy URL' }
            ]
        },
        {
            id: 'flameshot',
            name: 'Flameshot',
            platforms: 'Linux',
            steps: [
                { text: 'Needs curl, jq and xclip (swap xclip for wl-copy on Wayland).' },
                {
                    text: 'Bind this command to a keyboard shortcut. Select an area and the link lands in your clipboard.',
                    code: `sh -c 'flameshot gui --raw > /tmp/shot.png && [ -s /tmp/shot.png ] && curl -sF file=@/tmp/shot.png ${directUrl} | jq -r ".url // .error" | xclip -selection clipboard'`
                }
            ]
        },
        {
            id: 'grim',
            name: 'grim + slurp',
            platforms: 'Linux, Wayland',
            steps: [
                { text: 'For sway, Hyprland and other wlroots compositors. Needs curl, jq and wl-clipboard.' },
                {
                    text: 'Bind it in your compositor config, e.g. bindsym Print exec … in sway.',
                    code: `sh -c 'grim -g "$(slurp)" /tmp/shot.png && curl -sF file=@/tmp/shot.png ${directUrl} | jq -r ".url // .error" | wl-copy'`
                }
            ]
        },
        {
            id: 'macos',
            name: 'Screenshot shortcut',
            platforms: 'macOS',
            steps: [
                { text: 'In the Shortcuts app, make a shortcut with a single Run Shell Script action and paste this. Then give it a keyboard shortcut in its details.' },
                {
                    text: 'It uses the built-in screencapture and copies the link.',
                    code: `rm -f /tmp/shot.png; screencapture -i /tmp/shot.png && [ -f /tmp/shot.png ] && curl -sF file=@/tmp/shot.png ${directUrl} | sed -n 's/.*"url":"\\([^"]*\\)".*/\\1/p' | pbcopy`
                }
            ]
        },
        {
            id: 'upic',
            name: 'uPic',
            platforms: 'macOS',
            steps: [
                { text: 'Add a Custom host and set API URL to:', code: directUrl, copyLabel: 'Copy URL' },
                { text: 'Request method POST, file field name file, and URL path:', code: '["url"]', copyLabel: 'Copy' }
            ]
        },
        {
            id: 'shortcuts',
            name: 'Shortcuts',
            platforms: 'iPhone, iPad',
            steps: [
                { text: 'Make a shortcut that starts with Take Screenshot or Select Photos.' },
                { text: 'Add Get Contents of URL with this URL. Under Show More set Method to POST, Request Body to Form, and add a File field named file holding the screenshot.', code: directUrl, copyLabel: 'Copy URL' },
                { text: 'Then Get Dictionary Value for the key url, and Copy to Clipboard.' }
            ]
        },
        {
            id: 'curl',
            name: 'curl',
            platforms: 'Scripts, anything else',
            steps: [
                { text: 'Send one file as multipart/form-data. The reply is JSON with url (the upload page) and raw_url (the file itself).', code: `curl -F file=@shot.png ${directUrl}` }
            ]
        }
    ])

    function toggle() {
        open = !open
    }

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
        onclick={toggle}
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
        <div class="panel" id="screenshots-panel" role="region" aria-label="Screenshot uploaders" transition:slide={{ duration: 180 }}>
            <p class="intro">
                Upload screenshots straight from your screenshot tool. They stay unlisted: only people with the link see them.
            </p>

            <ul class="uploaders">
                {#each uploaders as uploader (uploader.id)}
                    {@const isOpen = expanded === uploader.id}
                    <li class:open={isOpen}>
                        <button
                            class="row"
                            type="button"
                            aria-expanded={isOpen}
                            aria-controls="uploader-{uploader.id}"
                            onclick={() => expanded = isOpen ? null : uploader.id}
                        >
                            <span class="name">{uploader.name}</span>
                            <span class="platforms">{uploader.platforms}</span>
                            {#if uploader.oneClick}<span class="badge">One-click</span>{/if}
                            <svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                        </button>

                        {#if isOpen}
                            <div class="body" id="uploader-{uploader.id}" transition:slide={{ duration: 160 }}>
                                {#if uploader.id === 'sharex'}
                                    <a class="fb-button download" href={sxcuUrl} download>
                                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" /></svg>
                                        Download ShareX config
                                    </a>
                                {/if}
                                <ol>
                                    {#each uploader.steps as step, index (index)}
                                        <li>
                                            <p>{step.text}</p>
                                            {#if step.code}
                                                <div class="code">
                                                    <code>{step.code}</code>
                                                    <CopyTextButton text={step.code} label={step.copyLabel ?? 'Copy command'} />
                                                </div>
                                            {/if}
                                        </li>
                                    {/each}
                                </ol>
                            </div>
                        {/if}
                    </li>
                {/each}
            </ul>

            <p class="note">
                To post to the public gallery instead, add <code>?public=1</code> to the upload URL.
            </p>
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
        width: min(30rem, calc(100vw - 3rem));
        max-height: calc(100dvh - 9rem);
        overflow-y: auto;
        overscroll-behavior: contain;
        box-sizing: border-box;
        padding: 1rem;
        color: #d9d3d5;
        background: #1b1a1a;
        border: 1px solid #5b5357;
        box-shadow: 0 1.5rem 3rem #0009;
        font-size: 0.9rem;
        line-height: 1.45;
        text-align: left;
    }

    p {
        margin: 0;
    }

    .intro {
        margin-bottom: 0.85rem;
        color: #9e9699;
    }

    .uploaders {
        margin: 0;
        padding: 0;
        list-style: none;
        border-top: 1px solid #3a3437;
    }

    .uploaders > li {
        border-bottom: 1px solid #3a3437;
    }

    .row {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        width: 100%;
        padding: 0.75rem 0.25rem;
        color: #d9d3d5;
        background: none;
        border: none;
        font: inherit;
        text-align: left;
        cursor: pointer;
        transition: color 0.2s ease-out;
    }

    .row:hover,
    .row:focus-visible,
    .open .row {
        color: #fff;
        outline: none;
    }

    .row:focus-visible .name {
        text-decoration: underline;
        text-underline-offset: 0.2em;
    }

    .name {
        font-weight: 600;
    }

    .platforms {
        color: #8a8285;
        font-size: 0.82rem;
    }

    .badge {
        padding: 0.1rem 0.45rem;
        color: #7dd3a7;
        border: 1px solid #7dd3a780;
        font-size: 0.72rem;
        letter-spacing: 0.03em;
        white-space: nowrap;
    }

    .chevron {
        width: 1rem;
        height: 1rem;
        margin-left: auto;
        flex: none;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.6;
        stroke-linecap: round;
        stroke-linejoin: round;
        transition: transform 0.2s ease-out;
    }

    .open .chevron {
        transform: rotate(180deg);
    }

    .body {
        padding: 0 0.25rem 1rem;
    }

    .download {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        margin-bottom: 0.85rem;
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

    ol {
        display: grid;
        gap: 0.7rem;
        margin: 0;
        padding-left: 1.2rem;
    }

    ol > li::marker {
        color: #8a8285;
    }

    .code {
        display: flex;
        align-items: flex-start;
        gap: 0.5rem;
        margin-top: 0.45rem;
    }

    code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 0.8rem;
    }

    .code code {
        flex: 1;
        min-width: 0;
        padding: 0.5rem 0.6rem;
        color: #f4f4f4;
        background: #121111;
        border: 1px solid #3a3437;
        overflow-wrap: anywhere;
        user-select: all;
    }

    .code :global(.copy-text) {
        flex: none;
        padding: 0.45rem 0.7rem;
        font-size: 0.8rem;
    }

    .note {
        margin-top: 0.85rem;
        color: #8a8285;
        font-size: 0.82rem;
    }

    .note code {
        color: #d9d3d5;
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
            max-height: calc(100dvh - 7rem);
        }

        .code {
            flex-direction: column;
            align-items: stretch;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .chevron { transition: none; }
    }
</style>
