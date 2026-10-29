import { z } from '@/lib/zod'
import { config } from '@/config'
import hostedJson from '@/data/content/hosted.json'
import type { EmbedCapabilities } from './embeds'
import type { LibraryEntry, PlayableSource } from './types'

/**
 * Hosted-video provider: films and episodes you have uploaded to a video
 * platform, mapped to TMDB titles in src/data/content/hosted.json.
 *
 * Every platform below publishes two documented URLs per video, so each
 * mapped item yields two sources:
 *   1. direct HLS, played by Dipflix's own player (full controls, subtitles,
 *      resume and Continue Watching);
 *   2. the platform's iframe player, used when HLS is blocked or fails.
 *
 * URL formats (official docs):
 *   Mux               https://docs.mux.com/guides/play-your-videos
 *   Cloudflare Stream https://developers.cloudflare.com/stream/viewing-videos/
 *   Bunny Stream      https://docs.bunny.net/docs/stream-embedding-videos
 */

const MUX_ID = /^[A-Za-z0-9]{20,64}$/
const CF_UID = /^[a-f0-9]{32}$/
const CF_CUSTOMER = /^[a-z0-9]{8,64}$/
const BUNNY_GUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
const HOSTNAME = /^(?=.{1,253}$)([a-z0-9-]+\.)+[a-z]{2,}$/

const base = {
  tmdbId: z.number().check(z.int(), z.positive()),
  mediaType: z.enum(['movie', 'tv']),
  season: z.optional(z.number().check(z.int(), z.gte(0))),
  episode: z.optional(z.number().check(z.int(), z.positive())),
  /** Shown in the Sources panel, e.g. "Director's cut" or "1080p". */
  label: z.optional(z.string().check(z.maxLength(80))),
  /** Your note on why you may stream it, e.g. "Own production" or "Licensed from X until 2027". */
  rights: z.string().check(z.minLength(1), z.maxLength(200)),
}

const itemSchema = z
  .discriminatedUnion('platform', [
    z.object({ ...base, platform: z.literal('mux'), playbackId: z.string().check(z.regex(MUX_ID, 'invalid Mux playback ID')) }),
    z.object({
      ...base,
      platform: z.literal('cloudflare-stream'),
      customerCode: z.string().check(z.regex(CF_CUSTOMER, 'invalid Cloudflare customer code')),
      videoUid: z.string().check(z.regex(CF_UID, 'invalid Cloudflare video UID')),
    }),
    z.object({
      ...base,
      platform: z.literal('bunny-stream'),
      libraryId: z.number().check(z.int(), z.positive()),
      videoId: z.string().check(z.regex(BUNNY_GUID, 'invalid Bunny video ID')),
      /** The library's CDN hostname, e.g. vz-abc123.b-cdn.net (Stream > API > CDN hostname). */
      cdnHostname: z.string().check(z.regex(HOSTNAME, 'invalid CDN hostname')),
    }),
  ])
  .check(
    z.superRefine((v, ctx) => {
      if (v.mediaType === 'tv' && (v.season == null || v.episode == null)) {
        ctx.addIssue({ code: 'custom', message: 'TV items need season and episode' })
      }
      if (v.mediaType === 'movie' && (v.season != null || v.episode != null)) {
        ctx.addIssue({ code: 'custom', message: 'movie items must not have season or episode' })
      }
    }),
  )

export type HostedItem = z.infer<typeof itemSchema>

export interface HostedConfig {
  enabled: boolean
  items: HostedItem[]
  /** Entries that failed validation, with the reason; shown in the console and Sources panel. */
  invalid: { index: number; reason: string }[]
}

export function parseHostedConfig(raw: unknown, enabled: boolean): HostedConfig {
  const list = (raw as { items?: unknown[] } | null)?.items
  if (!Array.isArray(list)) return { enabled, items: [], invalid: [] }
  const items: HostedItem[] = []
  const invalid: HostedConfig['invalid'] = []
  list.forEach((entry, index) => {
    const r = itemSchema.safeParse(entry)
    if (r.success) items.push(r.data)
    else invalid.push({ index, reason: r.error.issues.map((i) => i.message).join('; ') })
  })
  return { enabled, items, invalid }
}

export const hostedConfig = parseHostedConfig(hostedJson, config.hostedVideo)
if (hostedConfig.invalid.length) {
  console.warn('[hosted] ignored invalid entries in hosted.json', hostedConfig.invalid)
}

const PLATFORM: Record<HostedItem['platform'], { label: string; docs: string }> = {
  mux: { label: 'Mux', docs: 'https://docs.mux.com/guides/play-your-videos' },
  'cloudflare-stream': { label: 'Cloudflare Stream', docs: 'https://developers.cloudflare.com/stream/viewing-videos/' },
  'bunny-stream': { label: 'Bunny Stream', docs: 'https://docs.bunny.net/docs/stream-embedding-videos' },
}

/** The two documented URLs for a hosted video. */
export function hostedUrls(item: HostedItem): { hls: string; iframe: string } {
  switch (item.platform) {
    case 'mux':
      return {
        hls: `https://stream.mux.com/${item.playbackId}.m3u8`,
        iframe: `https://player.mux.com/${item.playbackId}?autoplay=true`,
      }
    case 'cloudflare-stream':
      return {
        hls: `https://customer-${item.customerCode}.cloudflarestream.com/${item.videoUid}/manifest/video.m3u8`,
        iframe: `https://customer-${item.customerCode}.cloudflarestream.com/${item.videoUid}/iframe?autoplay=true`,
      }
    case 'bunny-stream':
      return {
        hls: `https://${item.cdnHostname}/${item.videoId}/playlist.m3u8`,
        iframe: `https://iframe.mediadelivery.net/embed/${item.libraryId}/${item.videoId}?autoplay=true`,
      }
  }
}

const iframeCaps: EmbedCapabilities = { progress: false, fullscreen: true, ownControls: true }

interface Target {
  mediaType: 'movie' | 'tv'
  id: number
  title: string
}

function matches(item: HostedItem, t: Target, season?: number, episode?: number) {
  if (item.tmdbId !== t.id || item.mediaType !== t.mediaType) return false
  return t.mediaType === 'movie' || (item.season === season && item.episode === episode)
}

/** Sources for a movie or one episode. Returns [] when disabled, unmapped or the request is invalid. */
export function hostedSources(cfg: HostedConfig, t: Target, season?: number, episode?: number): PlayableSource[] {
  if (!cfg.enabled || !Number.isInteger(t.id) || t.id <= 0) return []
  if (t.mediaType === 'tv' && (!Number.isInteger(season) || !Number.isInteger(episode))) return []
  return cfg.items
    .filter((item) => matches(item, t, season, episode))
    .flatMap((item, i): PlayableSource[] => {
      const p = PLATFORM[item.platform]
      const urls = hostedUrls(item)
      const entry: LibraryEntry = {
        tmdbId: item.tmdbId,
        mediaType: item.mediaType,
        season: item.season,
        episode: item.episode,
        title: t.title,
        type: 'hls',
        url: urls.hls,
        durationSec: 0,
        license: item.rights,
        licenseUrl: '',
        credit: `${p.label}${item.label ? ` · ${item.label}` : ''}`,
        sourceName: p.label,
        checkedAt: '',
        subtitles: [],
      }
      const name = item.label ? ` · ${item.label}` : ''
      return [
        {
          kind: 'hls',
          id: `hosted:${item.platform}:${i}:hls`,
          providerId: 'hosted',
          providerLabel: p.label,
          label: `Direct stream${name} · ${item.rights}`,
          url: urls.hls,
          subtitles: [],
          entry,
        },
        {
          kind: 'embed',
          id: `hosted:${item.platform}:${i}:iframe`,
          providerId: 'hosted',
          providerLabel: `${p.label} player`,
          label: `Embedded player${name} · ${item.rights}`,
          url: urls.iframe,
          subtitles: [],
          entry: { ...entry, url: urls.iframe },
          embed: { platform: p.label, capabilities: iframeCaps, docs: p.docs },
        },
      ]
    })
}

/** Season/episode pairs of a series that are mapped to hosted videos. */
export function hostedEpisodes(cfg: HostedConfig, id: number): { season: number; episode: number }[] {
  if (!cfg.enabled) return []
  return cfg.items
    .filter((i) => i.mediaType === 'tv' && i.tmdbId === id)
    .map((i) => ({ season: i.season!, episode: i.episode! }))
}
