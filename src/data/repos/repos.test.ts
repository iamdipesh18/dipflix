import { describe, expect, it, vi } from 'vitest'
import { config } from '@/config'
import { storage } from '@/lib/storage'
import { strings } from '@/lib/strings'
import { LocalListRepo, LocalProfileRepo, LocalProgressRepo, LocalSearchHistoryRepo, LocalSettingsRepo } from './local'
import { applyImport, buildExport, parseImport } from './transfer'
import { RepoError } from './types'

describe('LocalProfileRepo', () => {
  it('creates, enforces the limit and rejects duplicate names', async () => {
    const repo = new LocalProfileRepo()
    for (let i = 0; i < config.limits.maxProfiles; i++) {
      await repo.create({ name: `P${i}`, avatarColor: '#fff', isKids: false })
    }
    await expect(repo.create({ name: 'Extra', avatarColor: '#fff', isKids: false })).rejects.toMatchObject({ code: 'limit' })
    const state = await repo.getState()
    expect(state.profiles).toHaveLength(config.limits.maxProfiles)
    await expect(repo.update(state.profiles[1]!.id, { name: 'p0' })).rejects.toMatchObject({ code: 'duplicate' })
  })

  it('removing a profile clears its data and active id', async () => {
    const repo = new LocalProfileRepo()
    const p = await repo.create({ name: 'A', avatarColor: '#fff', isKids: false })
    await repo.setActive(p.id)
    await new LocalListRepo().add(p.id, { tmdbId: 1, mediaType: 'movie', addedAt: 1 })
    await repo.remove(p.id)
    expect((await repo.getState()).activeProfileId).toBeNull()
    expect(storage.readRaw(`list:${p.id}`)).toBeUndefined()
  })

  it('falls back to defaults on corrupted data instead of throwing', async () => {
    localStorage.setItem(config.storagePrefix + 'profiles', '{not json')
    expect((await new LocalProfileRepo().getState()).profiles).toEqual([])
    localStorage.setItem(config.storagePrefix + 'list:x', JSON.stringify([{ bogus: true }]))
    expect(await new LocalListRepo().getAll('x')).toEqual([])
  })
})

describe('LocalListRepo', () => {
  it('adds without duplicates and returns newest first', async () => {
    const repo = new LocalListRepo()
    await repo.add('p', { tmdbId: 1, mediaType: 'movie', addedAt: 1 })
    await repo.add('p', { tmdbId: 2, mediaType: 'tv', addedAt: 2 })
    await repo.add('p', { tmdbId: 1, mediaType: 'movie', addedAt: 3 })
    const all = await repo.getAll('p')
    expect(all.map((i) => i.tmdbId)).toEqual([1, 2])
    await repo.remove('p', 2, 'tv')
    expect(await repo.getAll('p')).toHaveLength(1)
  })
})

describe('LocalProgressRepo', () => {
  it('keeps one row per movie and per episode', async () => {
    const repo = new LocalProgressRepo()
    await repo.save('p', { tmdbId: 1, mediaType: 'movie', positionSec: 10, durationSec: 100, updatedAt: 1 })
    await repo.save('p', { tmdbId: 1, mediaType: 'movie', positionSec: 20, durationSec: 100, updatedAt: 2 })
    await repo.save('p', { tmdbId: 9, mediaType: 'tv', season: 1, episode: 1, positionSec: 5, durationSec: 50, updatedAt: 3 })
    await repo.save('p', { tmdbId: 9, mediaType: 'tv', season: 1, episode: 2, positionSec: 5, durationSec: 50, updatedAt: 4 })
    const all = await repo.getAll('p')
    expect(all).toHaveLength(3)
    expect(all.find((p) => p.tmdbId === 1)?.positionSec).toBe(20)
  })
})

describe('recent searches and settings', () => {
  it('keeps the last 8 unique searches, newest first', async () => {
    const repo = new LocalSearchHistoryRepo()
    for (let i = 0; i < 10; i++) await repo.add('p', `q${i}`)
    await repo.add('p', 'Q9')
    const all = await repo.getAll('p')
    expect(all).toHaveLength(config.limits.recentSearches)
    expect(all[0]).toBe('Q9')
  })

  it('merges settings with defaults', async () => {
    const repo = new LocalSettingsRepo()
    expect((await repo.get()).theme).toBe('system')
    await repo.update({ theme: 'dark' })
    expect(await repo.get()).toMatchObject({ theme: 'dark', autoplayNext: true })
  })
})

describe('export and import', () => {
  it('round-trips all data into a cleared browser', async () => {
    const profiles = new LocalProfileRepo()
    const p = await profiles.create({ name: 'Round', avatarColor: '#fff', isKids: true })
    await profiles.setActive(p.id)
    await new LocalListRepo().add(p.id, { tmdbId: 7, mediaType: 'movie', addedAt: 1 })
    await new LocalSettingsRepo().update({ theme: 'light' })
    const file = JSON.parse(JSON.stringify(buildExport()))

    storage.clearAll()
    const parsed = parseImport(file)
    expect(parsed.ok).toBe(true)
    if (parsed.ok) applyImport(parsed.file)

    expect((await profiles.getState()).profiles[0]?.name).toBe('Round')
    expect(await new LocalListRepo().getAll(p.id)).toHaveLength(1)
    expect((await new LocalSettingsRepo().get()).theme).toBe('light')
  })

  it('rejects invalid files without touching existing data', async () => {
    await new LocalSettingsRepo().update({ theme: 'dark' })
    expect(parseImport({ app: 'other' }).ok).toBe(false)
    expect(parseImport(null).ok).toBe(false)
    expect((await new LocalSettingsRepo().get()).theme).toBe('dark')
  })
})

describe('import safety', () => {
  const link = { url: 'https://nas.local/film.mp4', label: 'film.mp4', addedAt: 1 }

  it('exports saved links and restores them on import', async () => {
    await new LocalProfileRepo().create({ name: 'L', avatarColor: '#fff', isKids: false })
    storage.write('links', { 'movie:1': [link] })
    const file = JSON.parse(JSON.stringify(buildExport()))
    expect(file.data.links).toEqual({ 'movie:1': [link] })

    storage.clearAll()
    const parsed = parseImport(file)
    if (!parsed.ok) throw new Error(parsed.error)
    applyImport(parsed.file)
    expect(storage.readRaw('links')).toEqual({ 'movie:1': [link] })
  })

  it('accepts an older backup without links and keeps the links saved here', async () => {
    await new LocalProfileRepo().create({ name: 'Old', avatarColor: '#fff', isKids: false })
    const file = JSON.parse(JSON.stringify(buildExport()))
    delete file.data.links
    storage.write('links', { 'movie:1': [link] })
    const parsed = parseImport(file)
    if (!parsed.ok) throw new Error(parsed.error)
    applyImport(parsed.file)
    expect(storage.readRaw('links')).toEqual({ 'movie:1': [link] })
  })

  it('rejects duplicate profile ids and names', () => {
    const profile = (id: string, name: string) => ({ id, name, avatarColor: '#fff', createdAt: 1 })
    const file = (profiles: unknown[]) => ({
      app: 'dipflix',
      version: 1,
      exportedAt: '2026-01-01',
      data: { profiles: { profiles, activeProfileId: null }, perProfile: {} },
    })
    expect(parseImport(file([profile('a', 'A'), profile('b', 'B')])).ok).toBe(true)
    expect(parseImport(file([profile('a', 'A'), profile('a', 'B')]))).toEqual({
      ok: false,
      error: strings.settings.importDuplicateIds,
    })
    expect(parseImport(file([profile('a', 'Ann'), profile('b', ' ann ')]))).toEqual({
      ok: false,
      error: strings.settings.importDuplicateNames,
    })
  })

  it('restores the previous data and throws when a write fails mid-import', async () => {
    const profiles = new LocalProfileRepo()
    const p = await profiles.create({ name: 'Keep', avatarColor: '#fff', isKids: false })
    await new LocalListRepo().add(p.id, { tmdbId: 5, mediaType: 'tv', addedAt: 1 })
    storage.write('links', { 'movie:1': [link] })
    const before = storage.snapshot()

    const other = { ...p, id: 'p_other', name: 'Other' }
    const parsed = parseImport({
      app: 'dipflix',
      version: 1,
      exportedAt: '2026-01-01',
      data: {
        profiles: { profiles: [other], activeProfileId: null },
        perProfile: { p_other: { list: [{ tmdbId: 9, mediaType: 'movie', addedAt: 2 }] } },
      },
    })
    if (!parsed.ok) throw new Error(parsed.error)

    const realWrite = storage.write.bind(storage)
    const spy = vi
      .spyOn(storage, 'write')
      .mockImplementation((name, value) => (name.startsWith('list:') ? false : realWrite(name, value)))
    expect(() => applyImport(parsed.file)).toThrow(RepoError)
    spy.mockRestore()

    expect(storage.snapshot()).toEqual(before)
    expect((await profiles.getState()).profiles.map((x) => x.name)).toEqual(['Keep'])
  })
})
