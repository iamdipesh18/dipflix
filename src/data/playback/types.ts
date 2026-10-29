import type { MediaType } from '@/data/tmdb/types'
import type { ProviderRegion, Video } from '@/data/tmdb/schemas'
import type { EmbedCapabilities } from './embeds'

export interface SubtitleTrack {
  lang: string
  label: string
  url: string
}

export interface LibraryEntry {
  tmdbId: number
  mediaType: MediaType
  season?: number
  episode?: number
  title: string
  type: 'hls' | 'mp4'
  url: string
  fallbackUrl?: string
  durationSec: number
  license: string
  licenseUrl: string
  credit: string
  sourceName: string
  checkedAt: string
  subtitles: SubtitleTrack[]
  /** Found automatically on the Internet Archive rather than curated in library.json. */
  auto?: boolean
  /** Streamed by a third-party embed site rather than a source you own or a licensed library. */
  thirdParty?: boolean
}

export type ProviderId = 'device' | 'media-folder' | 'hosted' | 'link' | 'library' | 'archive' | 'multiembed'

/** A playable stream from one provider. The player only needs this shape. */
export interface PlayableSource {
  /** embed = a platform's own player in an iframe (see embeds.ts); controls are the platform's. */
  kind: 'hls' | 'mp4' | 'embed'
  /** Unique per title, stable across renders (used for source selection). */
  id: string
  providerId: ProviderId
  providerLabel: string
  /** Short description shown in the source picker, e.g. a filename or license. */
  label: string
  url: string
  fallbackUrl?: string
  subtitles: SubtitleTrack[]
  entry: LibraryEntry
  /** Set for embed sources. */
  embed?: { platform: string; capabilities: EmbedCapabilities; docs: string }
}

/** Every title resolves to exactly one of these. */
export type PlaybackSource =
  | PlayableSource
  | { kind: 'trailer'; video: Video }
  | { kind: 'external'; providers: ProviderRegion; trailer: Video | null }
  | { kind: 'none' }

/** True for anything that plays the full title (direct video or a platform embed). */
export function isPlayable(s: PlaybackSource): s is PlayableSource {
  return s.kind === 'hls' || s.kind === 'mp4' || s.kind === 'embed'
}
