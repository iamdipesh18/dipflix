import {
  useInfiniteQuery,
  useQueries,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { useCallback } from 'react'
import { config } from '@/config'
import {
  discover,
  getDetail,
  getGenres,
  getList,
  getMovieDetail,
  getPerson,
  getSeason,
  getTvDetail,
  searchMulti,
  type ListName,
} from './endpoints'
import { isTmdbError } from './client'
import { MOVIE_GENRES, TV_GENRES } from './genres'
import { keys } from './keys'
import type { DiscoverFilters, MediaType, TitleDetail, TitleSummary } from './types'

const KIDS_LIST_FILTERS: Partial<Record<ListName, { type: MediaType; filters: DiscoverFilters }>> = {
  trending: { type: 'movie', filters: { kids: true } },
  popularMovies: { type: 'movie', filters: { kids: true } },
  topRatedMovies: { type: 'movie', filters: { kids: true, sort: 'vote_average.desc' } },
  popularSeries: { type: 'tv', filters: { kids: true } },
  topRatedSeries: { type: 'tv', filters: { kids: true, sort: 'vote_average.desc' } },
}

export function useGenres(type: MediaType) {
  return useQuery({
    queryKey: keys.genres(type),
    queryFn: ({ signal }) => getGenres(type, signal),
    staleTime: config.staleTime.config,
    gcTime: config.staleTime.config,
    placeholderData: type === 'movie' ? MOVIE_GENRES : TV_GENRES,
  })
}

/** One query per home row. Kids profiles get a family-friendly discover query instead. */
export function useList(name: ListName, kids = false) {
  const kidsDef = kids ? KIDS_LIST_FILTERS[name] : undefined
  return useQuery({
    queryKey: keys.list(name, kids),
    queryFn: async ({ signal }) => {
      const res = kidsDef
        ? await discover(kidsDef.type, kidsDef.filters, 1, signal)
        : await getList(name, 1, signal)
      return res.results
    },
    staleTime: config.staleTime.list,
    enabled: !kids || Boolean(kidsDef),
  })
}

export function useDiscover(type: MediaType, filters: DiscoverFilters, enabled = true) {
  return useQuery({
    queryKey: [...keys.discover(type, filters), 'first'],
    queryFn: ({ signal }) => discover(type, filters, 1, signal).then((r) => r.results),
    staleTime: config.staleTime.list,
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function useInfiniteDiscover(type: MediaType, filters: DiscoverFilters) {
  return useInfiniteQuery({
    queryKey: keys.discover(type, filters),
    queryFn: ({ pageParam, signal }) => discover(type, filters, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    staleTime: config.staleTime.list,
  })
}

export function useSearch(term: string, kids = false) {
  const q = term.trim()
  return useQuery({
    queryKey: keys.search(q, kids),
    queryFn: ({ signal }) => searchMulti(q, kids, signal),
    enabled: q.length >= config.limits.searchMinChars,
    staleTime: config.staleTime.list,
    placeholderData: (prev) => prev,
  })
}

export function useMovieDetail(id: number) {
  return useQuery({
    queryKey: keys.movie.detail(id),
    queryFn: ({ signal }) => getMovieDetail(id, signal),
    staleTime: config.staleTime.detail,
    enabled: Number.isFinite(id) && id > 0,
  })
}

export function useTvDetail(id: number) {
  return useQuery({
    queryKey: keys.tv.detail(id),
    queryFn: ({ signal }) => getTvDetail(id, signal),
    staleTime: config.staleTime.detail,
    enabled: Number.isFinite(id) && id > 0,
  })
}

export function useDetail(type: MediaType, id: number) {
  return useQuery({
    queryKey: keys.detail(type, id),
    queryFn: ({ signal }) => getDetail(type, id, signal),
    staleTime: config.staleTime.detail,
    enabled: Number.isFinite(id) && id > 0,
  })
}

export function useSeason(id: number, season: number | null) {
  return useQuery({
    queryKey: keys.tv.season(id, season ?? -1),
    queryFn: ({ signal }) => getSeason(id, season!, signal),
    staleTime: config.staleTime.detail,
    enabled: season != null && id > 0,
  })
}

export function usePerson(id: number) {
  return useQuery({
    queryKey: keys.person(id),
    queryFn: ({ signal }) => getPerson(id, signal),
    staleTime: config.staleTime.detail,
    enabled: Number.isFinite(id) && id > 0,
  })
}

/** Loads several titles by reference (My List, Collections, Continue Watching), sharing the detail cache. */
export function useTitles(refs: { id: number; mediaType: MediaType }[]) {
  return useQueries({
    queries: refs.map((r) => ({
      queryKey: keys.detail(r.mediaType, r.id),
      queryFn: ({ signal }: { signal: AbortSignal }) => getDetail(r.mediaType, r.id, signal),
      staleTime: config.staleTime.detail,
    })),
    combine: (results) => ({
      data: results.map((r) => r.data).filter((d): d is TitleDetail => d != null),
      isLoading: results.some((r) => r.isLoading),
      // Offline before anything loaded: the fetch waits for the network instead of failing.
      fetchStatus: results.some((r) => r.fetchStatus === 'paused' && r.data == null)
        ? ('paused' as const)
        : ('idle' as const),
      isError: results.length > 0 && results.every((r) => r.isError),
      failed: results.filter((r) => r.isError).length,
      error: results.find((r) => r.error)?.error ?? null,
      // Aligned with refs. A 404 means TMDB dropped the title; retrying will not bring it back.
      notFound: results.map((r) => isTmdbError(r.error) && r.error.isNotFound),
      refetch: () =>
        results.forEach((r) => (r.isError || r.fetchStatus === 'paused') && void r.refetch()),
    }),
  })
}

export function prefetchDetail(qc: QueryClient, t: Pick<TitleSummary, 'id' | 'mediaType'>) {
  return qc.prefetchQuery({
    queryKey: keys.detail(t.mediaType, t.id),
    queryFn: ({ signal }) => getDetail(t.mediaType, t.id, signal),
    staleTime: config.staleTime.detail,
  })
}

/** Prefetch a title's detail on hover or focus so navigation feels instant. */
export function usePrefetchDetail() {
  const qc = useQueryClient()
  return useCallback((t: Pick<TitleSummary, 'id' | 'mediaType'>) => void prefetchDetail(qc, t), [qc])
}
