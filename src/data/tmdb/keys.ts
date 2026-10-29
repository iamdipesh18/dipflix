import type { DiscoverFilters, MediaType } from './types'

/** One query-key factory so cache entries never collide. */
export const keys = {
  all: ['tmdb'] as const,
  genres: (type: MediaType) => ['tmdb', 'genres', type] as const,
  list: (name: string, kids = false) => ['tmdb', 'list', name, { kids }] as const,
  discover: (type: MediaType, filters: DiscoverFilters) => ['tmdb', 'discover', type, filters] as const,
  search: (term: string, kids = false) => ['tmdb', 'search', term.trim().toLowerCase(), { kids }] as const,
  movie: {
    detail: (id: number) => ['tmdb', 'movie', id] as const,
  },
  tv: {
    detail: (id: number) => ['tmdb', 'tv', id] as const,
    season: (id: number, season: number) => ['tmdb', 'tv', id, 'season', season] as const,
  },
  detail: (type: MediaType, id: number) => ['tmdb', type, id] as const,
  person: (id: number) => ['tmdb', 'person', id] as const,
  titles: (refs: string) => ['tmdb', 'titles', refs] as const,
}
