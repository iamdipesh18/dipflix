import { z } from '@/lib/zod'

/**
 * Storage shapes (plan section 9). They mirror the future database tables
 * (section 13) so the backend import in B3 is a direct copy.
 */
export const mediaTypeSchema = z.enum(['movie', 'tv'])

export const profileSchema = z.object({
  id: z.string().check(z.minLength(1)),
  name: z.string().check(z.minLength(1), z.maxLength(40)),
  avatarColor: z.string(),
  isKids: z._default(z.boolean(), false),
  createdAt: z.number(),
  subtitleLang: z._default(z.nullable(z.string()), null),
})

export const profilesStateSchema = z.object({
  profiles: z.array(profileSchema),
  activeProfileId: z.nullable(z.string()),
})

export const listItemSchema = z.object({
  tmdbId: z.number(),
  mediaType: mediaTypeSchema,
  addedAt: z.number(),
})

export const progressItemSchema = z.object({
  tmdbId: z.number(),
  mediaType: mediaTypeSchema,
  season: z.optional(z.number()),
  episode: z.optional(z.number()),
  positionSec: z.number().check(z.gte(0)),
  durationSec: z.number().check(z.gte(0)),
  updatedAt: z.number(),
})

export const ratingItemSchema = z.object({
  tmdbId: z.number(),
  mediaType: mediaTypeSchema,
  value: z.union([z.literal(1), z.literal(-1)]),
  ratedAt: z.number(),
})

/** Stream URLs saved per title key (see titleKey in data/playback/localProviders). */
export const savedLinkSchema = z.object({
  url: z.string().check(z.url()),
  label: z.string(),
  addedAt: z.number(),
})
export const savedLinksSchema = z.record(z.string(), z.array(savedLinkSchema))

export const settingsSchema = z.object({
  theme: z._default(z.enum(['system', 'light', 'dark']), 'system'),
  language: z._default(z.enum(['en', 'ne']), 'en'),
  autoplayNext: z._default(z.boolean(), true),
})

export type MediaTypeT = z.infer<typeof mediaTypeSchema>
export type Profile = z.infer<typeof profileSchema>
export type ProfilesState = z.infer<typeof profilesStateSchema>
export type ListItem = z.infer<typeof listItemSchema>
export type ProgressItem = z.infer<typeof progressItemSchema>
export type RatingItem = z.infer<typeof ratingItemSchema>
export type Settings = z.infer<typeof settingsSchema>
export type SavedLink = z.infer<typeof savedLinkSchema>
export type ThemePref = Settings['theme']

export const DEFAULT_SETTINGS: Settings = { theme: 'system', language: 'en', autoplayNext: true }

export interface ProfileRepo {
  getState(): Promise<ProfilesState>
  create(input: Pick<Profile, 'name' | 'avatarColor' | 'isKids'>): Promise<Profile>
  update(id: string, patch: Partial<Omit<Profile, 'id' | 'createdAt'>>): Promise<Profile>
  remove(id: string): Promise<void>
  setActive(id: string | null): Promise<void>
}

export interface ListRepo {
  getAll(profileId: string): Promise<ListItem[]>
  add(profileId: string, item: ListItem): Promise<void>
  remove(profileId: string, tmdbId: number, mediaType: MediaTypeT): Promise<void>
}

export interface ProgressRepo {
  getAll(profileId: string): Promise<ProgressItem[]>
  save(profileId: string, item: ProgressItem): Promise<void>
  remove(profileId: string, tmdbId: number, mediaType: MediaTypeT): Promise<void>
  clear(profileId: string): Promise<void>
}

export interface RatingRepo {
  getAll(profileId: string): Promise<RatingItem[]>
  set(profileId: string, item: RatingItem): Promise<void>
  remove(profileId: string, tmdbId: number, mediaType: MediaTypeT): Promise<void>
}

export interface SearchHistoryRepo {
  getAll(profileId: string): Promise<string[]>
  add(profileId: string, term: string): Promise<string[]>
  remove(profileId: string, term: string): Promise<void>
  clear(profileId: string): Promise<void>
}

export interface SettingsRepo {
  get(): Promise<Settings>
  update(patch: Partial<Settings>): Promise<Settings>
}

/** Thrown for rule violations the UI should show to the user (limits, duplicates). */
export class RepoError extends Error {
  constructor(
    message: string,
    readonly code: 'limit' | 'duplicate' | 'not-found' | 'storage',
  ) {
    super(message)
    this.name = 'RepoError'
  }
}
