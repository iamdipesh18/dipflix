import { z } from '@/lib/zod'
import { config } from '@/config'
import { storage } from '@/lib/storage'
import { strings } from '@/lib/strings'
import { readProfiles } from './local'
import {
  listItemSchema,
  profilesStateSchema,
  progressItemSchema,
  ratingItemSchema,
  RepoError,
  savedLinkSchema,
  savedLinksSchema,
  settingsSchema,
} from './types'

/** Export and import of everything a user created (plan section 9). */

const exportSchema = z.object({
  app: z.literal('dipflix'),
  version: z.literal(1),
  exportedAt: z.string(),
  data: z.object({
    profiles: profilesStateSchema,
    settings: z.optional(settingsSchema),
    // Optional: backups made before links were exported do not have it.
    links: z.optional(savedLinksSchema),
    perProfile: z.record(
      z.string(),
      z.object({
        list: z._default(z.array(listItemSchema), []),
        progress: z._default(z.array(progressItemSchema), []),
        ratings: z._default(z.array(ratingItemSchema), []),
        searches: z._default(
          z.array(z.string()).check(z.maxLength(config.limits.recentSearches)),
          [],
        ),
      }),
    ),
  }),
})

export type ExportFile = z.infer<typeof exportSchema>

const PER_PROFILE = ['list', 'progress', 'ratings', 'searches'] as const

export function buildExport(): ExportFile {
  const profiles = readProfiles()
  const perProfile: ExportFile['data']['perProfile'] = {}
  for (const p of profiles.profiles) {
    perProfile[p.id] = {
      list: storage.readArray(`list:${p.id}`, listItemSchema),
      progress: storage.readArray(`progress:${p.id}`, progressItemSchema),
      ratings: storage.readArray(`ratings:${p.id}`, ratingItemSchema),
      searches: storage.readArray(`searches:${p.id}`, z.string()),
    }
  }
  return {
    app: 'dipflix',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      profiles,
      settings: settingsSchema.safeParse(storage.readRaw('settings')).data,
      links: storage.readRecordOfArrays('links', savedLinkSchema),
      perProfile,
    },
  }
}

export function parseImport(
  json: unknown,
): { ok: true; file: ExportFile } | { ok: false; error: string } {
  const r = exportSchema.safeParse(json)
  if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? 'Invalid file' }
  const profiles = r.data.data.profiles.profiles
  if (profiles.length > config.limits.maxProfiles) return { ok: false, error: 'Too many profiles' }
  if (new Set(profiles.map((p) => p.id)).size !== profiles.length) {
    return { ok: false, error: strings.settings.importDuplicateIds }
  }
  if (new Set(profiles.map((p) => p.name.trim().toLowerCase())).size !== profiles.length) {
    return { ok: false, error: strings.settings.importDuplicateNames }
  }
  return { ok: true, file: r.data }
}

/**
 * Replaces all app data with a validated export. Validation happens before anything
 * is removed, and if any write fails (storage full) the previous data is put back.
 */
export function applyImport(file: ExportFile) {
  const before = storage.snapshot()
  // An older backup says nothing about links, so the ones saved here are kept.
  const links = file.data.links ?? storage.readRecordOfArrays('links', savedLinkSchema)
  const writes: [string, unknown][] = [['profiles', file.data.profiles]]
  if (file.data.settings) writes.push(['settings', file.data.settings])
  if (Object.keys(links).length) writes.push(['links', links])
  for (const [pid, data] of Object.entries(file.data.perProfile)) {
    if (!file.data.profiles.profiles.some((p) => p.id === pid)) continue
    for (const k of PER_PROFILE) {
      if (data[k].length) writes.push([`${k}:${pid}`, data[k]])
    }
  }

  storage.clearAll()
  for (const [name, value] of writes) {
    if (!storage.write(name, value)) {
      storage.restore(before)
      throw new RepoError(strings.settings.importSaveFailed, 'storage')
    }
  }
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
