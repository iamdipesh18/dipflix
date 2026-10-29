import { config } from '@/config'
import type { EmbedCapabilities } from './embeds'
import type { TitleRef } from './localProviders'
import type { PlayableSource } from './types'

/**
 * MultiEmbed provider: builds an iframe URL straight from the TMDB id.
 * Off unless VITE_ENABLE_MULTIEMBED=true (local experiments only).
 */

const BASE = 'https://multiembed.mov/'
const caps: EmbedCapabilities = { progress: false, fullscreen: true, ownControls: true }

export function multiEmbedUrl(t: Pick<TitleRef, 'mediaType' | 'id'>, season?: number, episode?: number): string | null {
  const params = new URLSearchParams({ video_id: String(t.id), tmdb: '1' })
  if (t.mediaType === 'tv') {
    if (season == null || episode == null) return null
    params.set('s', String(season))
    params.set('e', String(episode))
  }
  return `${BASE}?${params}`
}

export function multiEmbedSources(t: TitleRef, season?: number, episode?: number): PlayableSource[] {
  if (!config.multiEmbed) return []
  const url = multiEmbedUrl(t, season, episode)
  if (!url) return []
  return [
    {
      kind: 'embed',
      id: `multiembed:${t.mediaType}:${t.id}:${season ?? 0}:${episode ?? 0}`,
      providerId: 'multiembed',
      providerLabel: 'Online stream',
      label: '',
      url,
      subtitles: [],
      entry: {
        tmdbId: t.id,
        mediaType: t.mediaType,
        season,
        episode,
        title: t.title,
        type: 'mp4',
        url,
        durationSec: 0,
        license: 'Unverified third-party embed',
        licenseUrl: '',
        credit: 'multiembed.mov',
        sourceName: 'MultiEmbed',
        checkedAt: new Date().toISOString().slice(0, 10),
        subtitles: [],
        thirdParty: true,
      },
      embed: { platform: 'MultiEmbed', capabilities: caps, docs: BASE },
    },
  ]
}
