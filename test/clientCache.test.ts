import assert from 'node:assert/strict'
import test from 'node:test'
import {
    clearMemoryCaches,
    FEED_CACHE_KEY,
    FEED_CACHE_TTL_MS,
    getSavedHistoryVisibleCount,
    HISTORY_CACHE_KEY,
    HISTORY_FRESH_MS,
    isHistoryItemFresh,
    isSameCardSnapshot,
    MAX_HISTORY_CACHE_ITEMS,
    readCachedFeed,
    readCachedHistoryItems,
    removeCachedHistoryItems,
    setSavedHistoryVisibleCount,
    writeCachedFeed,
    writeCachedHistoryItems,
    type StorageLike
} from '../client/src/lib/upload/cache.ts'
import type { FeedItem, FeedResponse } from '../client/src/lib/upload/feed.ts'

function makeStorage(): StorageLike & { store: Map<string, string> } {
    const store = new Map<string, string>()
    return {
        store,
        getItem: (key) => store.get(key) ?? null,
        setItem: (key, value) => { store.set(key, value) },
        removeItem: (key) => { store.delete(key) }
    }
}

function makeItem(id: string, overrides: Partial<FeedItem> = {}): FeedItem {
    return {
        id,
        type: 'album',
        meta: { title: `Title ${id}`, desc: '' },
        views: 4,
        when: '2026-10-01T12:00:00.000Z',
        files: [{
            index: 0,
            filename: 'pic.png',
            size: 1024,
            mime: 'image/png',
            url: `https://femboyz.cloud/${id}/0`,
            stat_dl: 0
        }],
        ...overrides
    }
}

test('persists history metadata, hydrates across memory resets, and tracks freshness TTL', () => {
    clearMemoryCaches()
    const storage = makeStorage()
    const item = makeItem('123XABCD')
    const now = 1_000_000

    // Include extra fields (like `public` / full `note`) to confirm they are stripped on persist.
    const bloated = { ...item, public: true, note: 'very long full note body' } as unknown as FeedItem
    writeCachedHistoryItems([bloated], ['123XABCD'], storage, now)

    assert.equal(isHistoryItemFresh('123XABCD', now + HISTORY_FRESH_MS - 1), true)
    assert.equal(isHistoryItemFresh('123XABCD', now + HISTORY_FRESH_MS), false)

    const raw = JSON.parse(storage.getItem(HISTORY_CACHE_KEY)!) as { items: Record<string, Record<string, unknown>> }
    assert.equal('public' in raw.items['123XABCD']!, false)
    assert.equal('note' in raw.items['123XABCD']!, false)

    // Simulate a full reload (memory cleared, storage preserved).
    clearMemoryCaches()
    assert.equal(isHistoryItemFresh('123XABCD', now), false)
    assert.deepEqual(readCachedHistoryItems(['123XABCD'], storage), { '123XABCD': item })
})

test('prunes history cache to active IDs, respects the cap, and deletes removed IDs', () => {
    clearMemoryCaches()
    const storage = makeStorage()
    const items = Array.from({ length: MAX_HISTORY_CACHE_ITEMS + 10 }, (_, i) => makeItem(`ID${i}`))
    const activeIds = items.map((item) => item.id)

    writeCachedHistoryItems(items, activeIds, storage)
    const persisted = JSON.parse(storage.getItem(HISTORY_CACHE_KEY)!) as { items: Record<string, FeedItem> }
    assert.equal(Object.keys(persisted.items).length, MAX_HISTORY_CACHE_ITEMS)

    removeCachedHistoryItems(['ID0', 'ID1'], storage)
    clearMemoryCaches()
    assert.deepEqual(readCachedHistoryItems(['ID0', 'ID1', 'ID2'], storage), { ID2: items[2] })
})

test('recovers cleanly from corrupt history cache storage', () => {
    clearMemoryCaches()
    const storage = makeStorage()
    storage.setItem(HISTORY_CACHE_KEY, '{not json')

    assert.deepEqual(readCachedHistoryItems(['123XABCD'], storage), {})
    assert.equal(storage.getItem(HISTORY_CACHE_KEY), null)
})

test('caches full feed pages in memory and persists only the first page to sessionStorage', () => {
    clearMemoryCaches()
    const storage = makeStorage()
    const now = 2_000_000
    const page1: FeedResponse = {
        items: Array.from({ length: 20 }, (_, i) => makeItem(`P1_${i}`)),
        start: 0,
        end: 20,
        total: 40,
        has_more: true
    }
    const page2: FeedResponse = {
        items: Array.from({ length: 20 }, (_, i) => makeItem(`P2_${i}`)),
        start: 20,
        end: 40,
        total: 40,
        has_more: false
    }

    writeCachedFeed([page1, page2], storage, now)

    // In-memory read preserves all pages across SPA navigation.
    const fromMemory = readCachedFeed(storage, now + 5000)
    assert.equal(fromMemory?.fromMemory, true)
    assert.equal(fromMemory?.pages.length, 2)

    // After a reload (memory cleared), sessionStorage hydrates page 1 with accurate has_more.
    clearMemoryCaches()
    const fromStorage = readCachedFeed(storage, now + 5000)
    assert.equal(fromStorage?.fromMemory, false)
    assert.equal(fromStorage?.pages.length, 1)
    assert.equal(fromStorage?.pages[0]?.items.length, 20)
    assert.equal(fromStorage?.pages[0]?.has_more, true)
    assert.equal(fromStorage?.pages[0]?.total, 40)

    // Expired sessionStorage cache is discarded.
    const expired = readCachedFeed(storage, now + FEED_CACHE_TTL_MS + 1)
    assert.equal(expired, null)
    assert.equal(storage.getItem(FEED_CACHE_KEY), null)
})

test('isSameCardSnapshot detects unchanged cards while noticing metadata or file changes', () => {
    const a = makeItem('123XABCD', { views: 1 })
    const b = makeItem('123XABCD', { views: 9 })
    const renamed = makeItem('123XABCD', { meta: { title: 'New title', desc: '' } })

    assert.equal(isSameCardSnapshot(a, b), true)
    assert.equal(isSameCardSnapshot(a, renamed), false)
})

test('preserves history visibleCount in memory across SPA navigation', () => {
    clearMemoryCaches()
    assert.equal(getSavedHistoryVisibleCount(16), 16)
    setSavedHistoryVisibleCount(32)
    assert.equal(getSavedHistoryVisibleCount(16), 32)
})
