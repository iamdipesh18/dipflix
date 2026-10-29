import { config } from '@/config'

export type PosterSize = 'w185' | 'w342' | 'w500' | 'w780'
export type BackdropSize = 'w300' | 'w780' | 'w1280' | 'original'
export type ProfileSize = 'w185' | 'h632'
export type StillSize = 'w300' | 'w500'
export type LogoSize = 'w45' | 'w92'

/**
 * Builds an image URL as {IMAGE_BASE}/{size}{path}. Absolute URLs (used by
 * Dipflix Originals and demo data) pass through untouched. Returns null when
 * there is no image so callers can show a placeholder.
 */
export function tmdbImage(
  path: string | null | undefined,
  size: PosterSize | BackdropSize | ProfileSize | StillSize | LogoSize,
): string | null {
  if (!path) return null
  if (/^https?:\/\//.test(path)) return path
  return `${config.tmdb.imageBase}/${size}${path.startsWith('/') ? path : `/${path}`}`
}

/** A stable hue per id so placeholders differ but never flicker. */
export function placeholderHue(id: number): number {
  return (id * 47) % 360
}
