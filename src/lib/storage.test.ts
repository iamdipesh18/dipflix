import { afterEach, describe, expect, it, vi } from 'vitest'
import { config } from '@/config'
import { LocalListRepo, LocalProfileRepo } from '@/data/repos/local'
import { listItemSchema, savedLinkSchema } from '@/data/repos/types'
import { z } from '@/lib/zod'
import { resetStorageBackend, storage } from './storage'

const raw = (name: string) => localStorage.getItem(config.storagePrefix + name)
const put = (name: string, value: unknown) =>
  localStorage.setItem(config.storagePrefix + name, JSON.stringify(value))

afterEach(() => {
  vi.restoreAllMocks()
  resetStorageBackend()
})

describe('blocked storage', () => {
  it('falls back to memory so a profile can still be created this session', async () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    })
    resetStorageBackend()
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    const repo = new LocalProfileRepo()
    const p = await repo.create({ name: 'Guest', avatarColor: '#fff', isKids: false })
    await repo.setActive(p.id)
    expect(await repo.getState()).toMatchObject({ activeProfileId: p.id })
    await new LocalListRepo().add(p.id, { tmdbId: 1, mediaType: 'movie', addedAt: 1 })
    expect(await new LocalListRepo().getAll(p.id)).toHaveLength(1)
    // Still reported as blocked so the "not saved after you close this tab" banner shows.
    expect(storage.available()).toBe(false)
  })

  it('treats an empty store that refuses writes as blocked, but not a full one', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    put('settings', { theme: 'dark' })
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError')
    })
    resetStorageBackend()
    // Full store: existing data stays readable from localStorage.
    expect(storage.readRaw('settings')).toEqual({ theme: 'dark' })

    localStorage.clear()
    resetStorageBackend()
    expect(storage.write('x', 1)).toBe(true)
    expect(storage.available()).toBe(false)
    setItem.mockRestore()
    expect(raw('x')).toBeNull()
  })
})

describe('element-wise reads', () => {
  it('drops only the invalid rows of an array and backs up the raw value', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const value = [{ tmdbId: 1, mediaType: 'movie', addedAt: 1 }, { bogus: true }]
    put('list:p', value)
    expect(storage.readArray('list:p', listItemSchema)).toEqual([value[0]])
    expect(raw('list:p:corrupt')).toBe(JSON.stringify(value))
  })

  it('does not write a backup for clean data', () => {
    put('list:p', [{ tmdbId: 1, mediaType: 'movie', addedAt: 1 }])
    expect(storage.readArray('list:p', listItemSchema)).toHaveLength(1)
    expect(raw('list:p:corrupt')).toBeNull()
  })

  it('backs up unreadable JSON and non-array values before falling back', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    localStorage.setItem(config.storagePrefix + 'list:a', '{oops')
    expect(storage.readArray('list:a', listItemSchema)).toEqual([])
    expect(raw('list:a:corrupt')).toBe('{oops')

    put('settings', { theme: 'neon' })
    const schema = z.object({ theme: z.enum(['light', 'dark']) })
    expect(storage.read('settings', schema, { theme: 'light' })).toEqual({ theme: 'light' })
    expect(raw('settings:corrupt')).toBe(JSON.stringify({ theme: 'neon' }))
  })

  it('reads a record of arrays element by element', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const good = { url: 'https://nas.local/a.mp4', label: 'a.mp4', addedAt: 1 }
    put('links', {
      'movie:1': [good, { url: 'not a url', label: 'x', addedAt: 2 }],
      'movie:2': 'nonsense',
      'movie:3': [{ url: 'nope' }],
    })
    expect(storage.readRecordOfArrays('links', savedLinkSchema)).toEqual({ 'movie:1': [good] })
    expect(raw('links:corrupt')).not.toBeNull()
  })

  it('keeps the valid profiles when one is damaged', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ok = {
      id: 'p_1',
      name: 'Ok',
      avatarColor: '#fff',
      isKids: false,
      createdAt: 1,
      subtitleLang: null,
    }
    put('profiles', { profiles: [ok, { id: '', name: '' }], activeProfileId: 'p_1' })
    expect(await new LocalProfileRepo().getState()).toEqual({
      profiles: [ok],
      activeProfileId: 'p_1',
    })
    expect(raw('profiles:corrupt')).not.toBeNull()
  })
})
