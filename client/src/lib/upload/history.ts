import { removeCachedHistoryItems } from './cache.js'

const KEY = 'fbc_upload_history'

export function getHistory(): string[] {
    try {
        return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]
    } catch {
        return []
    }
}

export function addToHistory(id: string): void {
    const history = getHistory()
    if (history.includes(id)) return
    try {
        localStorage.setItem(KEY, JSON.stringify([id, ...history]))
    } catch {
        // ignore storage errors
    }
}

export function removeFromHistory(id: string): void {
    try {
        localStorage.setItem(KEY, JSON.stringify(getHistory().filter((item) => item !== id)))
    } catch {
        // ignore storage errors
    }
    removeCachedHistoryItems([id])
}
