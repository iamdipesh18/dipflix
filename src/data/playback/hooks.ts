import { useQueries, useQuery } from '@tanstack/react-query'
import { z } from '@/lib/zod'
import { config } from '@/config'
import { storage } from '@/lib/storage'
import type { MediaType, TitleDetail } from '@/data/tmdb/types'
import { findArchiveCopy, isEligible, type MatchTarget } from './archive'
import { hostedConfig, hostedEpisodes, hostedSources } from './hosted'
import { multiEmbedSources } from './multiembed'
import { getLibraryEntry, isInLibrary, libraryEpisodes, resolvePlayback } from './resolve'
import type { LibraryEntry, PlayableSource, PlaybackSource, ProviderId } from './types'
import { useMemo } from 'react'
import {
  deviceEpisodes,
  deviceSources,
  linkedEpisodes,
  linkSources,
  mediaFolderEpisodes,
  mediaFolderSources,
  useDeviceFilesVersion,
  useLinks,
  useMediaIndex,
  type TitleRef,
} from './localProviders'

/**
 * Archive lookups are cached in the browser (hits for 30 days, misses for 7)
 * so each film is searched once, and so cards can show a "Free" badge for
 * films already found.
 */
// Bump the version when matching rules change so old results are re-checked.
const CACHE_KEY = 'archive-cache-v2'
const HIT_TTL = 30 * 24 * 3600_000
const MISS_TTL = 7 * 24 * 3600_000

const cacheSchema = z.record(
  z.string(),
  z.object({
    at: z.number(),
    entry: z.nullable(z.custom<LibraryEntry>((v) => v != null && typeof v === 'object')),
  }),
)
type Cache = z.infer<typeof cacheSchema>

let memory: Cache | null = null
function cache(): Cache {
  if (!memory) memory = storage.read(CACHE_KEY, cacheSchema, {})
  return memory
}

function cached(id: number): LibraryEntry | null | undefined {
  const hit = cache()[String(id)]
  if (!hit) return undefined
  const ttl = hit.entry ? HIT_TTL : MISS_TTL
  return Date.now() - hit.at < ttl ? hit.entry : undefined
}

function remember(id: number, entry: LibraryEntry | null) {
  const next = { ...cache(), [String(id)]: { at: Date.now(), entry } }
  memory = next
  storage.write(CACHE_KEY, next)
}

/** True for library titles and films already found on the Internet Archive. */
export function isFreeToWatch(mediaType: MediaType, id: number): boolean {
  return isInLibrary(mediaType, id) || (mediaType === 'movie' && Boolean(cached(id)))
}

function targetOf(d: TitleDetail): MatchTarget {
  return {
    tmdbId: d.id,
    title: d.title,
    year: d.year ? Number(d.year) : null,
    runtimeMin: d.runtime,
    providers: d.providers,
  }
}

function archiveQuery(detail: TitleDetail | undefined, id: number) {
  return {
    queryKey: ['archive', id] as const,
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const hit = cached(id)
      if (hit !== undefined) return hit
      let timedOut = false
      const entry = await findArchiveCopy(targetOf(detail!), signal, {
        onTimeout: () => (timedOut = true),
      })
      // A slow archive.org is not a real miss; don't cache it as one for a week.
      if (entry || !timedOut) remember(id, entry)
      return entry
    },
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
  }
}

/** Checks several films at once (Home's free classics row); returns the ones with a free copy. */
export function useArchiveMatches(details: TitleDetail[], enabled: boolean) {
  return useQueries({
    queries: details.map((d) => ({
      ...archiveQuery(d, d.id),
      enabled: enabled && d.mediaType === 'movie' && isEligible(targetOf(d)),
    })),
    combine: (results) => ({
      found: details.filter((_, i) => results[i]?.data),
      pending: results.some((r) => r.isLoading),
    }),
  })
}

export interface ProviderStatus {
  id: ProviderId
  label: string
  /** off = provider not configured; na = provider does not apply to this title. */
  state: 'checking' | 'found' | 'none' | 'off' | 'na'
  count: number
}

const PROVIDER_LABELS: Record<ProviderId, string> = {
  device: 'File on this device',
  'media-folder': 'My media folder',
  hosted: 'Hosted video',
  link: 'Saved links',
  library: 'Dipflix library',
  archive: 'Internet Archive',
  multiembed: 'MultiEmbed',
}

function refOf(d: TitleDetail | undefined, mediaType: MediaType, id: number): TitleRef {
  return { mediaType, id, title: d?.title ?? '', year: d?.year ? Number(d.year) : null }
}

/**
 * Source discovery across every provider. Returns all playable sources in
 * preference order (your own files first, then the library, then the
 * Internet Archive), the status of each provider, and the non-playable
 * fallback (where-to-watch / trailer) when nothing plays.
 */
export function useSources(
  detail: TitleDetail | undefined,
  mediaType: MediaType,
  id: number,
  season?: number,
  episode?: number,
): {
  sources: PlayableSource[]
  source: PlaybackSource
  statuses: ProviderStatus[]
  checking: boolean
} {
  const index = useMediaIndex()
  const links = useLinks()
  const deviceVersion = useDeviceFilesVersion()

  const inLibrary = Boolean(getLibraryEntry(mediaType, id, season, episode))
  const canSearchArchive =
    Boolean(detail) && mediaType === 'movie' && !inLibrary && isEligible(targetOf(detail!))
  const archive = useQuery({ ...archiveQuery(detail, id), enabled: canSearchArchive })

  return useMemo(() => {
    const ref = refOf(detail, mediaType, id)
    const byProvider: Record<ProviderId, PlayableSource[]> = {
      device: detail ? deviceSources(ref, season, episode) : [],
      'media-folder': detail ? mediaFolderSources(index.data, ref, season, episode) : [],
      hosted: hostedSources(hostedConfig, ref, season, episode),
      link: linkSources(links.data, ref, season, episode),
      library: [],
      archive: [],
      multiembed: detail ? multiEmbedSources(ref, season, episode) : [],
    }
    const base = resolvePlayback({
      mediaType,
      id,
      season,
      episode,
      videos: detail?.videos,
      providers: detail?.providers,
    })
    if (base.kind === 'hls' || base.kind === 'mp4') byProvider.library.push(base)
    const a = archive.data
    if (a && !inLibrary) {
      byProvider.archive.push({
        kind: 'mp4',
        id: `archive:${a.url}`,
        providerId: 'archive',
        providerLabel: 'Internet Archive',
        label: a.license,
        url: a.url,
        fallbackUrl: a.fallbackUrl,
        subtitles: [],
        entry: a,
      })
    }

    const states: Record<ProviderId, ProviderStatus['state']> = {
      device: byProvider.device.length ? 'found' : 'none',
      'media-folder': index.isLoading
        ? 'checking'
        : !index.data?.enabled
          ? index.data?.supported
            ? 'off'
            : 'na'
          : byProvider['media-folder'].length
            ? 'found'
            : 'none',
      hosted:
        !hostedConfig.enabled || !hostedConfig.items.length
          ? 'off'
          : byProvider.hosted.length
            ? 'found'
            : 'none',
      link: byProvider.link.length ? 'found' : 'none',
      library: byProvider.library.length ? 'found' : 'none',
      archive: byProvider.archive.length
        ? 'found'
        : canSearchArchive && archive.isLoading
          ? 'checking'
          : canSearchArchive
            ? 'none'
            : 'na',
      multiembed: !config.multiEmbed ? 'off' : byProvider.multiembed.length ? 'found' : 'na',
    }
    const order: ProviderId[] = [
      'device',
      'media-folder',
      'hosted',
      'link',
      'library',
      'archive',
      'multiembed',
    ]
    const sources = order.flatMap((p) => byProvider[p])
    const statuses = order.map((p) => ({
      id: p,
      label: PROVIDER_LABELS[p],
      state: states[p],
      count: byProvider[p].length,
    }))
    const checking = sources.length === 0 && statuses.some((s) => s.state === 'checking')
    return { sources, source: sources[0] ?? base, statuses, checking }
    // deviceVersion re-runs this when a device file is added or removed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    detail,
    mediaType,
    id,
    season,
    episode,
    index.data,
    index.isLoading,
    links.data,
    archive.data,
    archive.isLoading,
    canSearchArchive,
    inLibrary,
    deviceVersion,
  ])
}

/** Back-compat wrapper: the best source plus the lookup state. */
export function usePlaybackSource(
  detail: TitleDetail | undefined,
  mediaType: MediaType,
  id: number,
  season?: number,
  episode?: number,
) {
  const { source, checking, sources, statuses } = useSources(detail, mediaType, id, season, episode)
  return { source, checking, sources, statuses }
}

/** Season order with specials (season 0) last, so Play starts at S1E1, not a special. */
export function compareEpisodes(
  a: { season: number; episode: number },
  b: { season: number; episode: number },
) {
  const sa = a.season === 0 ? Infinity : a.season
  const sb = b.season === 0 ? Infinity : b.season
  return sa === sb ? a.episode - b.episode : sa - sb
}

/**
 * Every playable episode of a series across providers, sorted, for the
 * episode list, the Play button and next-episode logic.
 */
export function usePlayableEpisodes(detail: TitleDetail | undefined, id: number) {
  const index = useMediaIndex()
  const links = useLinks()
  const deviceVersion = useDeviceFilesVersion()
  return useMemo(() => {
    const ref = refOf(detail, 'tv', id)
    const all = [
      ...libraryEpisodes(id).map((e) => ({ season: e.season!, episode: e.episode! })),
      ...(detail ? mediaFolderEpisodes(index.data, ref) : []),
      ...hostedEpisodes(hostedConfig, id),
      ...linkedEpisodes(links.data, id),
      ...deviceEpisodes(id),
      // MultiEmbed can play any episode TMDB lists (specials, season 0, excluded).
      ...(config.multiEmbed && detail?.tv
        ? detail.tv.seasons
            .filter((s) => s.season_number > 0)
            .flatMap((s) =>
              Array.from({ length: s.episode_count ?? 0 }, (_, i) => ({
                season: s.season_number,
                episode: i + 1,
              })),
            )
        : []),
    ]
    const seen = new Set<string>()
    const list = all
      .filter((e) => {
        const k = `${e.season}:${e.episode}`
        if (seen.has(k)) return false
        seen.add(k)
        return true
      })
      .sort(compareEpisodes)
    return { list, has: (s: number, e: number) => seen.has(`${s}:${e}`) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail, id, index.data, links.data, deviceVersion])
}
