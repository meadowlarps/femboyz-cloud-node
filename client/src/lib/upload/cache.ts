import type { FileData } from './downloader.js'
import { FEED_PAGE_SIZE, type FeedItem, type FeedResponse } from './feed.js'

export type StorageLike = {
    getItem(key: string): string | null
    setItem(key: string, value: string): void
    removeItem(key: string): void
}

export const HISTORY_CACHE_KEY = 'fbc_upload_history_cache_v1'
export const FEED_CACHE_KEY = 'fbc_public_feed_cache_v1'
export const MAX_HISTORY_CACHE_ITEMS = 100
export const HISTORY_FRESH_MS = 60_000
export const FEED_CACHE_TTL_MS = 10 * 60_000

type PersistedHistoryCache = {
    v: 1
    items: Record<string, FeedItem>
}

type PersistedFeedCache = {
    v: 1
    updatedAt: number
    page: FeedResponse
}

export type CachedFeed = {
    pages: FeedResponse[]
    updatedAt: number
    fromMemory: boolean
}

const VALID_TYPES = new Set(['files', 'album', 'playlist', 'link', 'note'])

// In-memory caches survive SPA navigation within the tab; Web Storage survives reloads.
const memoryHistory = new Map<string, FeedItem>()
const memoryHistoryValidatedAt = new Map<string, number>()
let memoryFeed: { pages: FeedResponse[]; updatedAt: number } | null = null
let memoryVisibleCount: number | null = null

function defaultLocalStorage(): StorageLike | null {
    try {
        return typeof localStorage === 'undefined' ? null : localStorage
    } catch {
        return null
    }
}

function defaultSessionStorage(): StorageLike | null {
    try {
        return typeof sessionStorage === 'undefined' ? null : sessionStorage
    } catch {
        return null
    }
}

function isFileData(value: unknown): value is FileData {
    if (!value || typeof value !== 'object') return false
    const file = value as Record<string, unknown>
    return typeof file.index === 'number'
        && typeof file.filename === 'string'
        && typeof file.size === 'number'
        && typeof file.mime === 'string'
        && typeof file.url === 'string'
        && typeof file.stat_dl === 'number'
}

export function isFeedItem(value: unknown): value is FeedItem {
    if (!value || typeof value !== 'object') return false
    const item = value as Record<string, unknown>
    if (typeof item.id !== 'string' || !item.id) return false
    if (typeof item.type !== 'string' || !VALID_TYPES.has(item.type)) return false
    if (!item.meta || typeof item.meta !== 'object') return false
    const meta = item.meta as Record<string, unknown>
    if (typeof meta.title !== 'string' || typeof meta.desc !== 'string') return false
    if (typeof item.views !== 'number' || typeof item.when !== 'string') return false
    if (!Array.isArray(item.files) || !item.files.every(isFileData)) return false
    if (item.link !== undefined && typeof item.link !== 'string') return false
    if (item.note_preview !== undefined && typeof item.note_preview !== 'string') return false
    if (item.note_length !== undefined && typeof item.note_length !== 'number') return false
    return true
}

/** Keeps only the compact card descriptor fields (strips `public` and full `note` text). */
function toFeedItem(item: FeedItem): FeedItem {
    return {
        id: item.id,
        type: item.type,
        meta: { title: item.meta.title, desc: item.meta.desc },
        views: item.views,
        when: item.when,
        files: item.files.map((file) => ({
            index: file.index,
            filename: file.filename,
            size: file.size,
            mime: file.mime,
            url: file.url,
            stat_dl: file.stat_dl
        })),
        ...(item.link !== undefined ? { link: item.link } : {}),
        ...(item.note_preview !== undefined ? { note_preview: item.note_preview } : {}),
        ...(item.note_length !== undefined ? { note_length: item.note_length } : {})
    }
}

function readPersistedHistoryMap(storage: StorageLike | null): Record<string, FeedItem> {
    if (!storage) return {}
    try {
        const raw = storage.getItem(HISTORY_CACHE_KEY)
        if (!raw) return {}
        const parsed = JSON.parse(raw) as unknown
        if (!parsed || typeof parsed !== 'object' || (parsed as PersistedHistoryCache).v !== 1) {
            storage.removeItem(HISTORY_CACHE_KEY)
            return {}
        }
        const rawItems = (parsed as PersistedHistoryCache).items
        if (!rawItems || typeof rawItems !== 'object' || Array.isArray(rawItems)) {
            storage.removeItem(HISTORY_CACHE_KEY)
            return {}
        }
        const items: Record<string, FeedItem> = {}
        for (const [id, value] of Object.entries(rawItems)) {
            if (isFeedItem(value) && value.id === id) items[id] = value
        }
        return items
    } catch {
        try { storage.removeItem(HISTORY_CACHE_KEY) } catch { /* ignore */ }
        return {}
    }
}

function writePersistedHistoryMap(items: Record<string, FeedItem>, storage: StorageLike | null): void {
    if (!storage) return
    try {
        const payload: PersistedHistoryCache = { v: 1, items }
        storage.setItem(HISTORY_CACHE_KEY, JSON.stringify(payload))
    } catch {
        // Ignore quota / private-browsing storage errors.
    }
}

export function readCachedHistoryItems(
    ids: string[],
    storage: StorageLike | null = defaultLocalStorage()
): Record<string, FeedItem> {
    const result: Record<string, FeedItem> = {}
    let persisted: Record<string, FeedItem> | undefined

    for (const id of ids) {
        const inMemory = memoryHistory.get(id)
        if (inMemory) {
            result[id] = inMemory
            continue
        }
        persisted ??= readPersistedHistoryMap(storage)
        const stored = persisted[id]
        if (stored) {
            memoryHistory.set(id, stored)
            result[id] = stored
        }
    }

    return result
}

export function isHistoryItemFresh(id: string, now: number = Date.now()): boolean {
    const validatedAt = memoryHistoryValidatedAt.get(id)
    return validatedAt !== undefined && now - validatedAt < HISTORY_FRESH_MS
}

export function writeCachedHistoryItems(
    items: FeedItem[],
    activeHistoryIds?: string[],
    storage: StorageLike | null = defaultLocalStorage(),
    now: number = Date.now()
): void {
    const persisted = readPersistedHistoryMap(storage)

    for (const item of items) {
        const compact = toFeedItem(item)
        memoryHistory.set(compact.id, compact)
        memoryHistoryValidatedAt.set(compact.id, now)
        persisted[compact.id] = compact
    }

    const pruned: Record<string, FeedItem> = {}
    if (activeHistoryIds) {
        for (const id of activeHistoryIds) {
            const entry = persisted[id]
            if (entry) pruned[id] = entry
            if (Object.keys(pruned).length >= MAX_HISTORY_CACHE_ITEMS) break
        }
    } else {
        const entries = Object.entries(persisted).slice(-MAX_HISTORY_CACHE_ITEMS)
        for (const [id, entry] of entries) pruned[id] = entry
    }

    writePersistedHistoryMap(pruned, storage)
}

export function removeCachedHistoryItems(
    ids: string[],
    storage: StorageLike | null = defaultLocalStorage()
): void {
    if (ids.length === 0) return
    const persisted = readPersistedHistoryMap(storage)
    let changed = false

    for (const id of ids) {
        memoryHistory.delete(id)
        memoryHistoryValidatedAt.delete(id)
        if (id in persisted) {
            delete persisted[id]
            changed = true
        }
    }

    if (changed) writePersistedHistoryMap(persisted, storage)
}

function isFeedResponse(value: unknown): value is FeedResponse {
    if (!value || typeof value !== 'object') return false
    const page = value as Record<string, unknown>
    return Array.isArray(page.items)
        && page.items.every(isFeedItem)
        && typeof page.start === 'number'
        && typeof page.end === 'number'
        && typeof page.total === 'number'
        && typeof page.has_more === 'boolean'
}

export function readCachedFeed(
    storage: StorageLike | null = defaultSessionStorage(),
    now: number = Date.now()
): CachedFeed | null {
    if (memoryFeed && memoryFeed.pages.length > 0) {
        return {
            pages: memoryFeed.pages,
            updatedAt: memoryFeed.updatedAt,
            fromMemory: true
        }
    }

    if (!storage) return null
    try {
        const raw = storage.getItem(FEED_CACHE_KEY)
        if (!raw) return null
        const parsed = JSON.parse(raw) as unknown
        if (!parsed || typeof parsed !== 'object') {
            storage.removeItem(FEED_CACHE_KEY)
            return null
        }
        const entry = parsed as PersistedFeedCache
        if (entry.v !== 1 || typeof entry.updatedAt !== 'number' || !isFeedResponse(entry.page)) {
            storage.removeItem(FEED_CACHE_KEY)
            return null
        }
        if (now - entry.updatedAt > FEED_CACHE_TTL_MS) {
            storage.removeItem(FEED_CACHE_KEY)
            return null
        }
        return {
            pages: [entry.page],
            updatedAt: entry.updatedAt,
            fromMemory: false
        }
    } catch {
        try { storage.removeItem(FEED_CACHE_KEY) } catch { /* ignore */ }
        return null
    }
}

export function writeCachedFeed(
    pages: FeedResponse[],
    storage: StorageLike | null = defaultSessionStorage(),
    now: number = Date.now()
): void {
    if (pages.length === 0) return
    memoryFeed = { pages, updatedAt: now }

    if (!storage) return
    const allItems = pages.flatMap((page) => page.items)
    const last = pages[pages.length - 1]!
    const persistedItems = allItems.slice(0, FEED_PAGE_SIZE).map(toFeedItem)
    const persistedEnd = Math.min(last.end, FEED_PAGE_SIZE)
    const snapshot: PersistedFeedCache = {
        v: 1,
        updatedAt: now,
        page: {
            items: persistedItems,
            start: 0,
            end: persistedEnd,
            total: last.total,
            has_more: persistedEnd < last.total
        }
    }
    try {
        storage.setItem(FEED_CACHE_KEY, JSON.stringify(snapshot))
    } catch {
        // Ignore quota / private-browsing storage errors.
    }
}

export function getSavedHistoryVisibleCount(fallback: number): number {
    return memoryVisibleCount ?? fallback
}

export function setSavedHistoryVisibleCount(count: number): void {
    memoryVisibleCount = count
}

/** True when the rendered card fields are identical, so revalidation won't reset card UI state. */
export function isSameCardSnapshot(a: FeedItem, b: FeedItem): boolean {
    if (
        a.id !== b.id
        || a.type !== b.type
        || a.when !== b.when
        || a.meta.title !== b.meta.title
        || a.meta.desc !== b.meta.desc
        || a.note_preview !== b.note_preview
        || a.note_length !== b.note_length
        || a.link !== b.link
        || a.files.length !== b.files.length
    ) return false

    return a.files.every((file, index) => {
        const other = b.files[index]
        return other !== undefined
            && file.index === other.index
            && file.filename === other.filename
            && file.size === other.size
            && file.mime === other.mime
            && file.url === other.url
    })
}

export function clearMemoryCaches(): void {
    memoryHistory.clear()
    memoryHistoryValidatedAt.clear()
    memoryFeed = null
    memoryVisibleCount = null
}
