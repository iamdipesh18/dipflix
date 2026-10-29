import type { MediaType } from '@/data/tmdb/types'

export function titleHref(t: { id: number; mediaType: MediaType }) {
  return `/${t.mediaType === 'movie' ? 'movie' : 'tv'}/${t.id}`
}

/** Adds a preferred source to a watch URL. */
export function withSource(href: string, sourceId?: string) {
  if (!sourceId) return href
  return `${href}${href.includes('?') ? '&' : '?'}src=${encodeURIComponent(sourceId)}`
}

export function watchHref(mediaType: MediaType, id: number, season?: number, episode?: number) {
  if (mediaType === 'tv' && season != null && episode != null) return `/watch/tv/${id}?s=${season}&e=${episode}`
  return `/watch/${mediaType}/${id}`
}
