'use client'

import { useCallback, useSyncExternalStore } from 'react'
import type { FeedItem } from '@/core/feed'

/** A saved post, kept on this device only (localStorage), newest first. */
export interface SavedItem {
  /** Stable identity, e.g. `recording:<id>` or `lesson:<id>`. */
  key: string
  kind: FeedItem['kind']
  title: string
  href: string
  /** The recording link (MediaThumb resolves its thumbnail) or an image URL. */
  thumb?: string | null
  mosqueName?: string
  savedAt: string
}

export const SAVED_STORAGE_KEY = 'mihrab:saved'
const CHANGE_EVENT = 'mihrab:saved-change'
const EMPTY: SavedItem[] = []

// Snapshot cache: useSyncExternalStore needs the same reference until the data changes.
let cachedRaw: string | null | undefined
let cachedItems: SavedItem[] = EMPTY

function isSavedItem(value: unknown): value is SavedItem {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    typeof v.key === 'string' &&
    typeof v.kind === 'string' &&
    typeof v.title === 'string' &&
    typeof v.href === 'string' &&
    typeof v.savedAt === 'string'
  )
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(SAVED_STORAGE_KEY)
  } catch {
    return null
  }
}

function getSnapshot(): SavedItem[] {
  const raw = readRaw()
  if (raw === cachedRaw) return cachedItems
  cachedRaw = raw
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : []
    cachedItems = Array.isArray(parsed) ? parsed.filter(isSavedItem) : EMPTY
  } catch {
    cachedItems = EMPTY
  }
  return cachedItems
}

function getServerSnapshot(): SavedItem[] {
  return EMPTY
}

function subscribe(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SAVED_STORAGE_KEY) onChange()
  }
  window.addEventListener('storage', onStorage) // other tabs
  window.addEventListener(CHANGE_EVENT, onChange) // this tab
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

function write(items: SavedItem[]): void {
  try {
    window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(items))
  } catch {
    // Storage full or blocked (private mode): nothing to persist to.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/** Toggles an item in the saved list; returns true when it is now saved. */
export function toggleSaved(item: SavedItem): boolean {
  const items = getSnapshot()
  const exists = items.some((i) => i.key === item.key)
  if (exists) {
    write(items.filter((i) => i.key !== item.key))
    return false
  }
  write([{ ...item, savedAt: new Date().toISOString() }, ...items])
  return true
}

export function removeSaved(key: string): void {
  write(getSnapshot().filter((i) => i.key !== key))
}

/** Saved items on this device, shared by every SaveButton and the Saved list. */
export function useSaved(): {
  items: SavedItem[]
  isSaved: (key: string) => boolean
  toggle: (item: SavedItem) => void
} {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const isSaved = useCallback((key: string) => items.some((i) => i.key === key), [items])
  const toggle = useCallback((item: SavedItem) => {
    toggleSaved(item)
  }, [])
  return { items, isSaved, toggle }
}
