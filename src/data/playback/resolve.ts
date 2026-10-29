import libraryJson from '@/data/content/library.json'
import type { MediaType } from '@/data/tmdb/types'
import type { ProviderRegion, Video } from '@/data/tmdb/schemas'
import type { LibraryEntry, PlaybackSource } from './types'

const library = libraryJson.items as LibraryEntry[]

function entryKey(mediaType: MediaType, id: number, season?: number, episode?: number) {
  return mediaType === 'tv' ? `tv:${id}:${season ?? 0}:${episode ?? 0}` : `movie:${id}`
}

const byKey = new Map(library.map((e) => [entryKey(e.mediaType, e.tmdbId, e.season, e.episode), e]))
const tvWithEpisodes = new Set(library.filter((e) => e.mediaType === 'tv').map((e) => e.tmdbId))

export function getLibraryEntry(
  mediaType: MediaType,
  id: number,
  season?: number,
  episode?: number,
): LibraryEntry | undefined {
  return byKey.get(entryKey(mediaType, id, season, episode))
}

/** True when Dipflix can stream at least something of this title in full. */
export function isInLibrary(mediaType: MediaType, id: number): boolean {
  return mediaType === 'tv' ? tvWithEpisodes.has(id) : byKey.has(entryKey('movie', id))
}

export function libraryEpisodes(id: number): LibraryEntry[] {
  return library
    .filter((e) => e.mediaType === 'tv' && e.tmdbId === id)
    .sort((a, b) => (a.season! - b.season!) * 1000 + (a.episode! - b.episode!))
}

export function libraryTitles(): { id: number; mediaType: MediaType }[] {
  const seen = new Set<string>()
  const out: { id: number; mediaType: MediaType }[] = []
  for (const e of library) {
    const k = `${e.mediaType}:${e.tmdbId}`
    if (seen.has(k)) continue
    seen.add(k)
    out.push({ id: e.tmdbId, mediaType: e.mediaType })
  }
  return out
}

/** Picks the best trailer: official YouTube trailers first, then teasers, then anything on YouTube. */
export function pickTrailer(videos: Video[] | undefined): Video | null {
  const yt = (videos ?? []).filter((v) => v.site === 'YouTube' && v.key)
  if (!yt.length) return null
  const rank = (v: Video) =>
    (v.type === 'Trailer' ? 0 : v.type === 'Teaser' ? 10 : 20) + (v.official ? 0 : 5)
  return [...yt].sort((a, b) => rank(a) - rank(b))[0] ?? null
}

export function hasProviders(region: ProviderRegion | null | undefined): region is ProviderRegion {
  if (!region) return false
  return Boolean(
    region.flatrate?.length || region.free?.length || region.ads?.length || region.rent?.length || region.buy?.length,
  )
}

export function librarySource(entry: LibraryEntry): PlaybackSource & { kind: 'hls' | 'mp4' } {
  return {
    kind: entry.type,
    id: `library:${entry.url}`,
    providerId: 'library',
    providerLabel: 'Dipflix library',
    label: entry.license,
    url: entry.url,
    fallbackUrl: entry.fallbackUrl,
    subtitles: entry.subtitles,
    entry,
  }
}

interface ResolveInput {
  mediaType: MediaType
  id: number
  season?: number
  episode?: number
  videos?: Video[]
  providers?: ProviderRegion | null
}

/**
 * Resolves what "Play" means for a title: a licensed library stream if we
 * have one, otherwise where-to-watch links, otherwise the trailer.
 */
export function resolvePlayback(input: ResolveInput): PlaybackSource {
  const entry = getLibraryEntry(input.mediaType, input.id, input.season, input.episode)
  if (entry) {
    return librarySource(entry)
  }
  const trailer = pickTrailer(input.videos)
  if (hasProviders(input.providers)) return { kind: 'external', providers: input.providers, trailer }
  if (trailer) return { kind: 'trailer', video: trailer }
  return { kind: 'none' }
}
