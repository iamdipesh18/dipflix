import { normalizeTitle } from './archive'

/**
 * Parses media filenames the way Plex/Jellyfin users name them:
 *   Inception (2010).mkv
 *   Inception.2010.1080p.BluRay.x264.mp4
 *   Movies/Inception (2010)/movie.mp4
 *   Breaking.Bad.S01E02.720p.mkv
 *   Breaking Bad/Season 1/Breaking Bad - 1x02 - Cat's in the Bag.mkv
 *   Breaking Bad/Season 1/S01E02.mkv
 */
export interface ParsedMedia {
  title: string
  year: number | null
  season: number | null
  episode: number | null
}

const QUALITY =
  /\b(2160p|1080p|1080i|720p|480p|4k|uhd|hdr|hdr10|dv|bluray|blu ray|brrip|bdrip|web dl|webdl|webrip|web|hdtv|hdrip|dvdrip|dvd|remux|x264|x265|h264|h265|hevc|avc|aac|ac3|dts|atmos|10bit|proper|repack|extended|unrated|remastered|imax|yify|yts|rarbg)\b/i

function clean(s: string) {
  return s
    .replace(/[[\]{}]/g, ' ')
    .replace(/[._]+/g, ' ')
    .replace(/\s+-\s+/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim()
}

function stripTail(s: string) {
  const q = s.search(QUALITY)
  const cut = q > 0 ? s.slice(0, q) : s
  return cut.replace(/[(\-–\s]+$/g, '').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()
}

function parseOne(raw: string): ParsedMedia {
  const s = clean(raw)
  const ep = s.match(/^(.*?)\bs(\d{1,2})\s*e(\d{1,3})\b/i) ?? s.match(/^(.*?)\b(\d{1,2})x(\d{2,3})\b/i)
  if (ep) {
    return { title: stripTail(ep[1]!.replace(/[-–]\s*$/, '')), year: null, season: Number(ep[2]), episode: Number(ep[3]) }
  }
  // The year is the last 19xx/20xx that is not at the very start (so "1917 (2019)" works).
  const years = [...s.matchAll(/\(?\b(19\d{2}|20\d{2})\b\)?/g)].filter((m) => (m.index ?? 0) > 0)
  const y = years[0]
  if (y) {
    return { title: stripTail(s.slice(0, y.index)), year: Number(y[1]), season: null, episode: null }
  }
  return { title: stripTail(s), year: null, season: null, episode: null }
}

const GENERIC = /^(movie|film|video|feature|main|episode|ep|e\d+|s\d+e\d+|\d+)$/i

/** Uses the filename first, then folder names for anything the filename lacks. */
export function parseMediaPath(relPath: string): ParsedMedia {
  const parts = relPath.split('/')
  const file = parts.pop()!.replace(/\.[^.]+$/, '')
  const parsed = parseOne(file)
  const folders = parts.filter((p) => !/^(season|series|s)\s*\d+$/i.test(clean(p)) && !/^(movies?|films?|tv|tv shows|shows|series)$/i.test(p))
  const seasonFolder = parts.map(clean).find((p) => /^(season|series|s)\s*\d+$/i.test(p))

  if (!parsed.title || GENERIC.test(parsed.title)) {
    const folder = folders.length ? parseOne(folders[folders.length - 1]!) : null
    if (folder?.title) {
      parsed.title = folder.title
      parsed.year ??= folder.year
    }
  }
  if (parsed.episode != null && parsed.season == null && seasonFolder) {
    parsed.season = Number(seasonFolder.match(/\d+/)![0])
  }
  // "Show/Season 1/03 - Name.mkv": number-only episode files inside a season folder.
  if (parsed.episode == null && seasonFolder) {
    const n = file.match(/^(?:e|ep|episode)?\s*(\d{1,3})\b/i)
    if (n) {
      parsed.season = Number(seasonFolder.match(/\d+/)![0])
      parsed.episode = Number(n[1])
      const show = folders.length ? parseOne(folders[folders.length - 1]!) : null
      if (show?.title) parsed.title = show.title
    }
  }
  return parsed
}

/** Does a parsed file belong to this TMDB title (and episode)? */
export function matchesTitle(
  p: ParsedMedia,
  t: { title: string; originalTitle?: string; year: number | null; mediaType: 'movie' | 'tv' },
): boolean {
  if (!p.title) return false
  if (t.mediaType === 'movie' && p.episode != null) return false
  if (t.mediaType === 'tv' && p.episode == null) return false
  const names = [t.title, t.originalTitle].filter(Boolean).map((n) => normalizeTitle(n!))
  if (!names.includes(normalizeTitle(p.title))) return false
  if (t.mediaType === 'movie' && p.year != null && t.year != null && Math.abs(p.year - t.year) > 1) return false
  return true
}
