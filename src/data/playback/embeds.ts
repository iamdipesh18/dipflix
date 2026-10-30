/**
 * Iframe embed adapters for platforms with documented, official embed URLs.
 * Each adapter turns a page or share URL into that platform's embed URL and
 * says which controls the embedded player exposes to us (cross-origin
 * iframes cannot be seeked, timed or subtitled from the parent page).
 *
 * These cover pasted links; the TMDB-id MultiEmbed source lives in multiembed.ts.
 */

export interface EmbedCapabilities {
  /** The parent page can read progress (none of these can, so Continue Watching is not updated). */
  progress: boolean
  fullscreen: boolean
  /** Controls live inside the iframe (the provider's own player UI). */
  ownControls: boolean
}

export interface EmbedAdapter {
  id: 'youtube' | 'vimeo' | 'archive'
  label: string
  /** Returns the embed URL, or null when the URL is not for this platform. */
  toEmbed: (url: URL) => string | null
  capabilities: EmbedCapabilities
  docs: string
}

const caps: EmbedCapabilities = { progress: false, fullscreen: true, ownControls: true }

const YT_ID = /^[\w-]{11}$/

const EMBED_ADAPTERS: EmbedAdapter[] = [
  {
    id: 'youtube',
    label: 'YouTube',
    docs: 'https://developers.google.com/youtube/player_parameters',
    capabilities: caps,
    toEmbed: (u) => {
      const host = u.hostname.replace(/^www\.|^m\./, '')
      let id: string | null = null
      if (host === 'youtu.be') id = u.pathname.slice(1)
      else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        id = u.pathname === '/watch' ? u.searchParams.get('v') : u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/)?.[1] ?? null
      }
      if (!id || !YT_ID.test(id)) return null
      const start = Number(u.searchParams.get('t') ?? u.searchParams.get('start') ?? '') || 0
      return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1${start ? `&start=${start}` : ''}`
    },
  },
  {
    id: 'vimeo',
    label: 'Vimeo',
    docs: 'https://developer.vimeo.com/player/sdk/embed',
    capabilities: caps,
    toEmbed: (u) => {
      const host = u.hostname.replace(/^www\./, '')
      if (host !== 'vimeo.com' && host !== 'player.vimeo.com') return null
      const m = u.pathname.match(/(?:^\/video)?\/(\d+)(?:\/([\da-f]+))?/)
      if (!m) return null
      // Unlisted videos carry a privacy hash, either in the path or as ?h=.
      const hash = m[2] ?? u.searchParams.get('h')
      return `https://player.vimeo.com/video/${m[1]}?autoplay=1${hash ? `&h=${hash}` : ''}`
    },
  },
  {
    id: 'archive',
    label: 'Internet Archive',
    docs: 'https://help.archive.org/help/embedding-archive-org-items/',
    capabilities: caps,
    toEmbed: (u) => {
      if (u.hostname.replace(/^www\./, '') !== 'archive.org') return null
      const m = u.pathname.match(/^\/(?:details|embed)\/([^/?#]+)(?:\/([^?#]+))?/)
      if (!m) return null
      return `https://archive.org/embed/${m[1]}${m[2] ? `/${m[2]}` : ''}`
    },
  },
]

/** Finds the adapter for a URL (only the platforms listed above). */
export function resolveEmbed(raw: string): { adapter: EmbedAdapter; embedUrl: string } | null {
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    return null
  }
  if (u.protocol !== 'https:') return null
  for (const adapter of EMBED_ADAPTERS) {
    const embedUrl = adapter.toEmbed(u)
    if (embedUrl) return { adapter, embedUrl }
  }
  return null
}

export type LinkKind = 'embed' | 'hls' | 'mp4'

/** Classifies a saved link: a supported embed page, an HLS playlist, or a direct video file. */
export function classifyLink(raw: string): LinkKind {
  if (resolveEmbed(raw)) return 'embed'
  return /\.m3u8(\?|#|$)/i.test(raw) ? 'hls' : 'mp4'
}

export type LinkValidation = { ok: true; url: string } | { ok: false; reason: 'malformed' | 'protocol' | 'credentials' }

/** Validates a URL before saving it; credentials embedded in URLs are refused so they never land in storage. */
export function validateLink(raw: string): LinkValidation {
  let u: URL
  try {
    u = new URL(raw.trim())
  } catch {
    return { ok: false, reason: 'malformed' }
  }
  if (!/^https?:$/.test(u.protocol)) return { ok: false, reason: 'protocol' }
  if (u.username || u.password) return { ok: false, reason: 'credentials' }
  return { ok: true, url: u.toString() }
}
