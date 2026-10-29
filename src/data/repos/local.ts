import { z } from '@/lib/zod'
import { config } from '@/config'
import { keepValid, storage } from '@/lib/storage'
import { uid } from '@/lib/utils'
import {
  DEFAULT_SETTINGS,
  listItemSchema,
  profileSchema,
  progressItemSchema,
  ratingItemSchema,
  RepoError,
  settingsSchema,
  type ListItem,
  type ListRepo,
  type MediaTypeT,
  type Profile,
  type ProfileRepo,
  type ProfilesState,
  type ProgressItem,
  type ProgressRepo,
  type RatingItem,
  type RatingRepo,
  type SearchHistoryRepo,
  type Settings,
  type SettingsRepo,
} from './types'

/** localStorage implementations of the repositories (v0.1). */

const EMPTY_PROFILES: ProfilesState = { profiles: [], activeProfileId: null }
const MAX_PROGRESS_ITEMS = 400

function write(name: string, value: unknown) {
  if (!storage.write(name, value)) {
    throw new RepoError('Could not save. Browser storage may be full or blocked.', 'storage')
  }
}

const profilesRawSchema = z.object({
  profiles: z.array(z.unknown()),
  activeProfileId: z._default(z.nullable(z.string()), null),
})

/** Profiles read one by one, so a single damaged profile does not hide the others. */
export function readProfiles(): ProfilesState {
  return storage.readWith(
    'profiles',
    (json) => {
      const r = profilesRawSchema.safeParse(json)
      const kept = r.success ? keepValid(r.data.profiles, profileSchema) : null
      if (!r.success || !kept) return null
      return {
        data: { profiles: kept.data, activeProfileId: r.data.activeProfileId },
        clean: kept.clean,
      }
    },
    EMPTY_PROFILES,
  )
}

const same = (a: { tmdbId: number; mediaType: string }, id: number, type: string) =>
  a.tmdbId === id && a.mediaType === type

export class LocalProfileRepo implements ProfileRepo {
  private read(): ProfilesState {
    const state = readProfiles()
    // Repair a dangling active id (e.g. after a manual edit or partial import).
    if (state.activeProfileId && !state.profiles.some((p) => p.id === state.activeProfileId)) {
      return { ...state, activeProfileId: null }
    }
    return state
  }

  async getState() {
    return this.read()
  }

  async create(input: Pick<Profile, 'name' | 'avatarColor' | 'isKids'>) {
    const state = this.read()
    if (state.profiles.length >= config.limits.maxProfiles) {
      throw new RepoError(`You can have up to ${config.limits.maxProfiles} profiles.`, 'limit')
    }
    const name = input.name.trim()
    if (state.profiles.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
      throw new RepoError('Another profile already uses this name', 'duplicate')
    }
    const profile: Profile = {
      id: uid('p_'),
      name,
      avatarColor: input.avatarColor,
      isKids: input.isKids,
      createdAt: Date.now(),
      subtitleLang: null,
    }
    write('profiles', { ...state, profiles: [...state.profiles, profile] })
    return profile
  }

  async update(id: string, patch: Partial<Omit<Profile, 'id' | 'createdAt'>>) {
    const state = this.read()
    const current = state.profiles.find((p) => p.id === id)
    if (!current) throw new RepoError('Profile not found', 'not-found')
    if (patch.name) {
      const name = patch.name.trim()
      if (state.profiles.some((p) => p.id !== id && p.name.toLowerCase() === name.toLowerCase())) {
        throw new RepoError('Another profile already uses this name', 'duplicate')
      }
      patch = { ...patch, name }
    }
    const next = { ...current, ...patch }
    write('profiles', { ...state, profiles: state.profiles.map((p) => (p.id === id ? next : p)) })
    return next
  }

  async remove(id: string) {
    const state = this.read()
    write('profiles', {
      profiles: state.profiles.filter((p) => p.id !== id),
      activeProfileId: state.activeProfileId === id ? null : state.activeProfileId,
    })
    for (const k of ['list', 'progress', 'ratings', 'searches']) storage.removeWithBackup(`${k}:${id}`)
  }

  async setActive(id: string | null) {
    const state = this.read()
    if (id && !state.profiles.some((p) => p.id === id)) throw new RepoError('Profile not found', 'not-found')
    write('profiles', { ...state, activeProfileId: id })
  }
}

export class LocalListRepo implements ListRepo {
  private read(pid: string) {
    return storage.readArray(`list:${pid}`, listItemSchema)
  }
  async getAll(pid: string) {
    return this.read(pid).sort((a, b) => b.addedAt - a.addedAt)
  }
  async add(pid: string, item: ListItem) {
    const items = this.read(pid).filter((i) => !same(i, item.tmdbId, item.mediaType))
    write(`list:${pid}`, [item, ...items])
  }
  async remove(pid: string, tmdbId: number, mediaType: MediaTypeT) {
    write(`list:${pid}`, this.read(pid).filter((i) => !same(i, tmdbId, mediaType)))
  }
}

export class LocalProgressRepo implements ProgressRepo {
  private read(pid: string) {
    return storage.readArray(`progress:${pid}`, progressItemSchema)
  }
  async getAll(pid: string) {
    return this.read(pid).sort((a, b) => b.updatedAt - a.updatedAt)
  }
  /** Keeps one row per title (movies) or per episode (series), newest first. */
  async save(pid: string, item: ProgressItem) {
    const rest = this.read(pid).filter(
      (i) =>
        !(
          same(i, item.tmdbId, item.mediaType) &&
          (item.mediaType === 'movie' || (i.season === item.season && i.episode === item.episode))
        ),
    )
    write(`progress:${pid}`, [item, ...rest].slice(0, MAX_PROGRESS_ITEMS))
  }
  async remove(pid: string, tmdbId: number, mediaType: MediaTypeT) {
    write(`progress:${pid}`, this.read(pid).filter((i) => !same(i, tmdbId, mediaType)))
  }
  async clear(pid: string) {
    storage.remove(`progress:${pid}`)
  }
}

export class LocalRatingRepo implements RatingRepo {
  private read(pid: string) {
    return storage.readArray(`ratings:${pid}`, ratingItemSchema)
  }
  async getAll(pid: string) {
    return this.read(pid)
  }
  async set(pid: string, item: RatingItem) {
    write(`ratings:${pid}`, [item, ...this.read(pid).filter((i) => !same(i, item.tmdbId, item.mediaType))])
  }
  async remove(pid: string, tmdbId: number, mediaType: MediaTypeT) {
    write(`ratings:${pid}`, this.read(pid).filter((i) => !same(i, tmdbId, mediaType)))
  }
}

export class LocalSearchHistoryRepo implements SearchHistoryRepo {
  private read(pid: string) {
    return storage.readArray(`searches:${pid}`, z.string())
  }
  async getAll(pid: string) {
    return this.read(pid)
  }
  async add(pid: string, term: string) {
    const t = term.trim()
    if (!t) return this.read(pid)
    const next = [t, ...this.read(pid).filter((s) => s.toLowerCase() !== t.toLowerCase())].slice(
      0,
      config.limits.recentSearches,
    )
    write(`searches:${pid}`, next)
    return next
  }
  async remove(pid: string, term: string) {
    write(`searches:${pid}`, this.read(pid).filter((s) => s !== term))
  }
  async clear(pid: string) {
    storage.remove(`searches:${pid}`)
  }
}

export class LocalSettingsRepo implements SettingsRepo {
  async get(): Promise<Settings> {
    return storage.read('settings', settingsSchema, DEFAULT_SETTINGS)
  }
  async update(patch: Partial<Settings>) {
    const next = { ...(await this.get()), ...patch }
    write('settings', next)
    return next
  }
}
