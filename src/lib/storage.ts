import type { z } from '@/lib/zod'
import { config } from '@/config'

/**
 * The only module that touches localStorage. Every read is validated with a
 * Zod schema; bad or missing data falls back to the default and is logged.
 * Every write is wrapped because storage can be full or blocked.
 */
const prefix = config.storagePrefix
const CORRUPT_SUFFIX = ':corrupt'

/** Map-backed Storage used when the browser refuses localStorage: data lives for this tab only. */
export function createMemoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
  }
}

let resolved: { store: Storage | null; blocked: boolean } | null = null

function resolve(): { store: Storage | null; blocked: boolean } {
  if (typeof window === 'undefined') return { store: null, blocked: true }
  try {
    const s = window.localStorage
    if (!s) throw new Error('no localStorage')
    try {
      const probe = prefix + '__probe'
      s.setItem(probe, '1')
      s.removeItem(probe)
    } catch (err) {
      // A full store still holds the user's data; only an empty one that refuses writes
      // (old Safari private mode: quota 0) is treated as blocked.
      if (s.length > 0) return { store: s, blocked: false }
      throw err
    }
    return { store: s, blocked: false }
  } catch {
    // Safari "block all cookies" and some webviews throw on access. Fall back to memory so
    // profiles and lists still work for this session; the UI warns that nothing persists.
    console.warn('[storage] localStorage is blocked, keeping data in memory for this tab')
    return { store: createMemoryStorage(), blocked: true }
  }
}

function store(): Storage | null {
  resolved ??= resolve()
  return resolved.store
}

/** Test hook: forget the chosen backend so the next call probes localStorage again. */
export function resetStorageBackend() {
  resolved = null
}

/** Keeps the raw value next to the key before it is overwritten with repaired data. */
function backupCorrupt(s: Storage, name: string, raw: string) {
  const key = prefix + name + CORRUPT_SUFFIX
  try {
    if (s.getItem(key) !== raw) s.setItem(key, raw)
  } catch {
    /* storage full: the backup is best-effort */
  }
}

/** The result of a lenient parse: `clean` is false when something had to be dropped. */
export type Salvaged<T> = { data: T; clean: boolean }

/** Keeps the valid elements of an array so one bad row does not wipe the rest. */
export function keepValid<T>(value: unknown, item: z.ZodMiniType<T>): Salvaged<T[]> | null {
  if (!Array.isArray(value)) return null
  const data: T[] = []
  for (const el of value) {
    const r = item.safeParse(el)
    if (r.success) data.push(r.data)
  }
  return { data, clean: data.length === value.length }
}

export const storage = {
  /**
   * Reads with a custom parser. When the parser drops anything (or the JSON is
   * unreadable) the raw value is copied to `<name>:corrupt` before any later write
   * replaces it.
   */
  readWith<T>(name: string, parse: (json: unknown) => Salvaged<T> | null, fallback: T): T {
    const s = store()
    if (!s) return fallback
    let raw: string | null
    try {
      raw = s.getItem(prefix + name)
    } catch {
      return fallback
    }
    if (raw == null) return fallback
    let json: unknown
    try {
      json = JSON.parse(raw)
    } catch {
      console.warn(`[storage] unreadable JSON at "${name}", using defaults`)
      backupCorrupt(s, name, raw)
      return fallback
    }
    const r = parse(json)
    if (r?.clean) return r.data
    console.warn(
      r
        ? `[storage] dropped invalid entries at "${name}"`
        : `[storage] invalid data at "${name}", using defaults`,
    )
    backupCorrupt(s, name, raw)
    return r ? r.data : fallback
  },

  read<T>(name: string, schema: z.ZodMiniType<T>, fallback: T): T {
    return this.readWith(
      name,
      (json) => {
        const r = schema.safeParse(json)
        return r.success ? { data: r.data, clean: true } : null
      },
      fallback,
    )
  },

  /** An array read element by element: invalid rows are dropped, valid ones kept. */
  readArray<T>(name: string, item: z.ZodMiniType<T>): T[] {
    return this.readWith(name, (json) => keepValid(json, item), [])
  },

  /** A record of arrays (e.g. links per title) read element by element. */
  readRecordOfArrays<T>(name: string, item: z.ZodMiniType<T>): Record<string, T[]> {
    return this.readWith<Record<string, T[]>>(
      name,
      (json) => {
        if (typeof json !== 'object' || json === null || Array.isArray(json)) return null
        const data: Record<string, T[]> = {}
        let clean = true
        for (const [k, v] of Object.entries(json)) {
          const r = keepValid(v, item)
          if (!r?.clean) clean = false
          if (r?.data.length) data[k] = r.data
        }
        return { data, clean }
      },
      {},
    )
  },

  write(name: string, value: unknown): boolean {
    const s = store()
    if (!s) return false
    try {
      s.setItem(prefix + name, JSON.stringify(value))
      return true
    } catch (err) {
      console.warn(`[storage] could not write "${name}"`, err)
      return false
    }
  },

  remove(name: string) {
    try {
      store()?.removeItem(prefix + name)
    } catch {
      /* storage blocked: nothing to remove */
    }
  },

  /** Removes a key and the `:corrupt` backup kept for it. */
  removeWithBackup(name: string) {
    this.remove(name)
    this.remove(name + CORRUPT_SUFFIX)
  },

  /** All keys owned by the app, without the prefix. */
  keys(): string[] {
    const s = store()
    if (!s) return []
    const out: string[] = []
    try {
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i)
        if (k?.startsWith(prefix)) out.push(k.slice(prefix.length))
      }
    } catch {
      /* storage blocked */
    }
    return out
  },

  readRaw(name: string): unknown {
    try {
      const raw = store()?.getItem(prefix + name)
      return raw == null ? undefined : JSON.parse(raw)
    } catch {
      return undefined
    }
  },

  /** The raw strings of every app key, for restoring after a failed bulk change. */
  snapshot(): Map<string, string> {
    const s = store()
    const out = new Map<string, string>()
    if (!s) return out
    for (const k of this.keys()) {
      try {
        const raw = s.getItem(prefix + k)
        if (raw != null) out.set(k, raw)
      } catch {
        /* storage blocked */
      }
    }
    return out
  },

  /** Replaces all app keys with a snapshot. Returns false if any key could not be written. */
  restore(snap: Map<string, string>): boolean {
    this.clearAll()
    const s = store()
    if (!s) return snap.size === 0
    let ok = true
    for (const [k, raw] of snap) {
      try {
        s.setItem(prefix + k, raw)
      } catch {
        ok = false
      }
    }
    return ok
  },

  clearAll() {
    for (const k of this.keys()) this.remove(k)
  },

  /** False when data only lives in memory (storage blocked) or the store refuses writes. */
  available(): boolean {
    const s = store()
    if (!s || resolved?.blocked) return false
    try {
      const probe = prefix + '__probe'
      s.setItem(probe, '1')
      s.removeItem(probe)
      return true
    } catch {
      return false
    }
  },

  /** Calls back with the unprefixed key when another tab changes app data. */
  subscribe(cb: (name: string | null) => void): () => void {
    if (typeof window === 'undefined') return () => {}
    const handler = (e: StorageEvent) => {
      if (e.key === null) return cb(null)
      if (e.key.startsWith(prefix)) cb(e.key.slice(prefix.length))
    }
    window.addEventListener('storage', handler)
    return () => window.removeEventListener('storage', handler)
  },
}
