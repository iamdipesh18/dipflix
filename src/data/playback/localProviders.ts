import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useSyncExternalStore } from 'react'
import { z } from '@/lib/zod'
import { storage } from '@/lib/storage'
import { savedLinkSchema, type SavedLink } from '@/data/repos/types'
import type { MediaType } from '@/data/tmdb/types'
import { resolveEmbed } from './embeds'
import { matchesTitle, parseMediaPath, type ParsedMedia } from './filename'
import type { LibraryEntry, PlayableSource } from './types'

/**
 * Providers for media you own:
 *  - media folder: files in MEDIA_DIR served by the local dev server;
 *  - links: stream URLs you attach to a title (your own media server, NAS…);
 *  - device: a file picked from this computer, kept for the browser session.
 */

export interface TitleRef {
  mediaType: MediaType
  id: number
  title: string
  originalTitle?: string
  year: number | null
}

export function titleKey(mediaType: MediaType, id: number, season?: number, episode?: number) {
  return mediaType === 'tv' && season != null && episode != null ? `tv:${id}:${season}:${episode}` : `${mediaType}:${id}`
}

const today = () => new Date().toISOString().slice(0, 10)

function ownEntry(t: TitleRef, url: string, name: string, sourceName: string, season?: number, episode?: number): LibraryEntry {
  return {
    tmdbId: t.id,
    mediaType: t.mediaType,
    season,
    episode,
    title: t.title,
    type: /\.m3u8(\?|$)/i.test(url) ? 'hls' : 'mp4',
    url,
    durationSec: 0,
    license: 'Your own copy',
    licenseUrl: '',
    credit: name,
    sourceName,
    checkedAt: today(),
    subtitles: [],
  }
}

/* ---------------- media folder ---------------- */

const mediaFileSchema = z.object({
  path: z.string(),
  name: z.string(),
  size: z.number(),
  subtitles: z._default(z.array(z.object({ path: z.string(), lang: z.string() })), []),
})
const indexSchema = z.object({ enabled: z.boolean(), root: z.optional(z.string()), files: z.array(mediaFileSchema) })
export type MediaIndex = z.infer<typeof indexSchema> & {
  parsed: (z.infer<typeof mediaFileSchema> & { meta: ParsedMedia })[]
  /** False on static hosting (e.g. Vercel): there is no local media server at all. */
  supported?: boolean
}

const EMPTY_INDEX: MediaIndex = { enabled: false, files: [], parsed: [], supported: false }

async function fetchIndex(refresh = false): Promise<MediaIndex> {
  try {
    const res = await fetch(`/__media/index.json${refresh ? '?refresh=1' : ''}`, { headers: { accept: 'application/json' } })
    // Static hosting (no dev server) answers with index.html or 404: the folder is simply off.
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) return EMPTY_INDEX
    const data = indexSchema.parse(await res.json())
    return { ...data, supported: true, parsed: data.files.map((f) => ({ ...f, meta: parseMediaPath(f.path) })) }
  } catch {
    return EMPTY_INDEX
  }
}

export function useMediaIndex() {
  return useQuery({ queryKey: ['media-index'], queryFn: () => fetchIndex(), staleTime: 30_000, gcTime: Infinity, retry: false })
}

export function useRefreshMediaIndex() {
  const qc = useQueryClient()
  return useCallback(async () => {
    const data = await fetchIndex(true)
    qc.setQueryData(['media-index'], data)
    return data
  }, [qc])
}

const fileUrl = (p: string) => `/__media/file/${p.split('/').map(encodeURIComponent).join('/')}`

const LANG_NAMES: Record<string, string> = { en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch', it: 'Italiano', ne: 'नेपाली', hi: 'हिन्दी', ja: '日本語', und: 'Subtitles' }

export function mediaFolderSources(index: MediaIndex | undefined, t: TitleRef, season?: number, episode?: number): PlayableSource[] {
  if (!index?.enabled) return []
  return index.parsed
    .filter((f) => matchesTitle(f.meta, t) && (t.mediaType === 'movie' || (f.meta.season === season && f.meta.episode === episode)))
    // Files whose name confirms the year rank first; a year-less name could be another film with the same title.
    .sort((x, y) => Number(y.meta.year != null) - Number(x.meta.year != null))
    .map((f) => {
      const unsure = t.mediaType === 'movie' && f.meta.year == null
      const entry = ownEntry(t, fileUrl(f.path), f.path, 'Media folder', season, episode)
      const subtitles = f.subtitles.map((s, i) => ({
        lang: s.lang === 'und' ? `und${i || ''}` : s.lang,
        label: LANG_NAMES[s.lang] ?? s.lang.toUpperCase(),
        url: fileUrl(s.path),
      }))
      entry.subtitles = subtitles
      return {
        kind: entry.type,
        id: `media-folder:${f.path}`,
        providerId: 'media-folder' as const,
        providerLabel: 'My media folder',
        label: `${f.name} · ${(f.size / 1024 ** 3).toFixed(1)} GB${unsure ? ' · no year in filename, check it is the right film' : ''}`,
        url: entry.url,
        subtitles,
        entry,
      }
    })
}

/** Season/episode pairs of a series that exist in the media folder. */
export function mediaFolderEpisodes(index: MediaIndex | undefined, t: TitleRef): { season: number; episode: number }[] {
  if (!index?.enabled || t.mediaType !== 'tv') return []
  return index.parsed
    .filter((f) => matchesTitle(f.meta, t) && f.meta.season != null && f.meta.episode != null)
    .map((f) => ({ season: f.meta.season!, episode: f.meta.episode! }))
}

/* ---------------- saved links ---------------- */

export type { SavedLink }

// Element-wise, so one bad URL drops only that link and not every saved link.
const readLinks = () => storage.readRecordOfArrays('links', savedLinkSchema)

export function useLinks() {
  return useQuery({ queryKey: ['user', 'links'], queryFn: readLinks, staleTime: Infinity, gcTime: Infinity })
}

/** The label shown for a new link: the file name, or platform and page for an embed. */
export function linkLabel(url: string): string {
  const parsed = new URL(url)
  const embed = resolveEmbed(url)
  if (embed) return `${embed.adapter.label}: ${parsed.host}${parsed.pathname}`
  const name = parsed.pathname.split('/').pop() || parsed.host
  try {
    return decodeURIComponent(name)
  } catch {
    // A literal % in the name (e.g. "50%off.mp4") is not valid percent-encoding.
    return name
  }
}

/** Both mutations return false when storage refused the write; the cache is then left as is. */
export function useLinkMutations() {
  const qc = useQueryClient()
  const save = (next: Record<string, SavedLink[]>) => {
    if (!storage.write('links', next)) return false
    qc.setQueryData(['user', 'links'], next)
    return true
  }
  return {
    add: (key: string, url: string, label: string) => {
      const all = readLinks()
      const list = (all[key] ?? []).filter((l) => l.url !== url)
      return save({ ...all, [key]: [{ url, label, addedAt: Date.now() }, ...list] })
    },
    remove: (key: string, url: string) => {
      const all = readLinks()
      const list = (all[key] ?? []).filter((l) => l.url !== url)
      const next = { ...all }
      if (list.length) next[key] = list
      else delete next[key]
      return save(next)
    },
  }
}

export function linkSources(links: Record<string, SavedLink[]> | undefined, t: TitleRef, season?: number, episode?: number): PlayableSource[] {
  const list = links?.[titleKey(t.mediaType, t.id, season, episode)] ?? []
  return list.map((l): PlayableSource => {
    const embed = resolveEmbed(l.url)
    const entry = ownEntry(t, embed?.embedUrl ?? l.url, l.label, embed ? embed.adapter.label : 'Saved link', season, episode)
    if (embed) {
      return {
        kind: 'embed',
        id: `link:${l.url}`,
        providerId: 'link',
        providerLabel: `${embed.adapter.label} embed`,
        label: l.label,
        url: embed.embedUrl,
        subtitles: [],
        entry,
        embed: { platform: embed.adapter.label, capabilities: embed.adapter.capabilities, docs: embed.adapter.docs },
      }
    }
    return {
      kind: entry.type,
      id: `link:${l.url}`,
      providerId: 'link',
      providerLabel: 'Saved link',
      label: l.label,
      url: l.url,
      subtitles: [],
      entry,
    }
  })
}

export function linkedEpisodes(links: Record<string, SavedLink[]> | undefined, id: number) {
  return Object.keys(links ?? {})
    .map((k) => k.match(new RegExp(`^tv:${id}:(\\d+):(\\d+)$`)))
    .filter((m): m is RegExpMatchArray => m != null)
    .map((m) => ({ season: Number(m[1]), episode: Number(m[2]) }))
}

/* ---------------- device files (session only) ---------------- */

const deviceFiles = new Map<string, { name: string; url: string; size: number }>()
const listeners = new Set<() => void>()
let version = 0
const emit = () => {
  version++
  listeners.forEach((l) => l())
}

export function addDeviceFile(key: string, file: File) {
  const old = deviceFiles.get(key)
  if (old) URL.revokeObjectURL(old.url)
  deviceFiles.set(key, { name: file.name, size: file.size, url: URL.createObjectURL(file) })
  emit()
}

export function removeDeviceFile(key: string) {
  const old = deviceFiles.get(key)
  if (old) URL.revokeObjectURL(old.url)
  deviceFiles.delete(key)
  emit()
}

export function useDeviceFilesVersion() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => version,
  )
}

export function deviceSources(t: TitleRef, season?: number, episode?: number): PlayableSource[] {
  const f = deviceFiles.get(titleKey(t.mediaType, t.id, season, episode))
  if (!f) return []
  const entry = ownEntry(t, f.url, f.name, 'This device', season, episode)
  entry.type = 'mp4'
  return [
    {
      kind: 'mp4',
      id: `device:${f.name}`,
      providerId: 'device',
      providerLabel: 'File on this device',
      label: `${f.name} · ${(f.size / 1024 ** 3).toFixed(1)} GB`,
      url: f.url,
      subtitles: [],
      entry,
    },
  ]
}

export function deviceEpisodes(id: number) {
  return [...deviceFiles.keys()]
    .map((k) => k.match(new RegExp(`^tv:${id}:(\\d+):(\\d+)$`)))
    .filter((m): m is RegExpMatchArray => m != null)
    .map((m) => ({ season: Number(m[1]), episode: Number(m[2]) }))
}

export const VIDEO_ACCEPT = 'video/*,.mkv,.m4v,.webm,.mov'

/** Whether the media folder holds a copy of this title (used for the "Yours" card badge). */
export function useOwnsTitle(t: { mediaType: MediaType; id: number; title: string; year: string }): boolean {
  const { data } = useMediaIndex()
  if (!data?.enabled || !data.parsed.length) return false
  const ref = { mediaType: t.mediaType, id: t.id, title: t.title, year: t.year ? Number(t.year) : null }
  return data.parsed.some((f) => matchesTitle(f.meta, ref))
}
