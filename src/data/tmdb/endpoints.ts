import { config } from '@/config'
import { isOriginalId, originalItems, originalSeasons, originalTv } from '@/data/content/originals'
import { tmdbGet, TmdbError } from './client'
import {
  genreListSchema,
  movieDetailSchema,
  movieListSchema,
  multiListSchema,
  personDetailSchema,
  seasonSchema,
  tvDetailSchema,
  tvListSchema,
} from './schemas'
import { fromMovie, fromMulti, fromPerson, fromTv, keepTitle, movieDetail, personDetail, tvDetail } from './normalize'
import type { DiscoverFilters, MediaType, Paged, PersonSummary, SearchResults, TitleSummary } from './types'

type Signal = AbortSignal | undefined

function toPaged<T>(raw: { page: number; total_pages: number; total_results: number }, results: T[]): Paged<T> {
  // TMDB refuses pages above 500.
  return { page: raw.page, totalPages: Math.min(raw.total_pages, 500), totalResults: raw.total_results, results }
}

export async function getGenres(type: MediaType, signal?: Signal) {
  const res = await tmdbGet(`/genre/${type}/list`, {}, genreListSchema, signal)
  return res.genres
}

/** Named home-page lists. Kids profiles get a family-friendly discover query instead. */
export const LISTS = {
  trending: { path: '/trending/all/week', type: 'all' },
  popularMovies: { path: '/movie/popular', type: 'movie' },
  topRatedMovies: { path: '/movie/top_rated', type: 'movie' },
  nowPlaying: { path: '/movie/now_playing', type: 'movie' },
  upcoming: { path: '/movie/upcoming', type: 'movie' },
  popularSeries: { path: '/tv/popular', type: 'tv' },
  topRatedSeries: { path: '/tv/top_rated', type: 'tv' },
  onTheAir: { path: '/tv/on_the_air', type: 'tv' },
} as const

export type ListName = keyof typeof LISTS

export async function getList(name: ListName, page = 1, signal?: Signal): Promise<Paged<TitleSummary>> {
  const def = LISTS[name]
  if (def.type === 'all') {
    const raw = await tmdbGet(def.path, { page }, multiListSchema, signal)
    const items = raw.results
      .map((r) => (r ? fromMulti(r) : null))
      .filter((t): t is TitleSummary => t != null && keepTitle(t))
    return toPaged(raw, items)
  }
  if (def.type === 'movie') {
    const raw = await tmdbGet(def.path, { page, region: name === 'nowPlaying' || name === 'upcoming' ? config.tmdb.region : undefined }, movieListSchema, signal)
    return toPaged(raw, raw.results.map(fromMovie).filter((t) => keepTitle(t)))
  }
  const raw = await tmdbGet(def.path, { page }, tvListSchema, signal)
  return toPaged(raw, raw.results.map(fromTv).filter((t) => keepTitle(t)))
}

export function discoverParams(type: MediaType, f: DiscoverFilters, page: number) {
  const isMovie = type === 'movie'
  let sort = f.sort || 'popularity.desc'
  if (!isMovie) sort = sort.replace('primary_release_date', 'first_air_date').replace('title.', 'name.')
  const withGenres = f.withGenres ?? (f.genre ? String(f.genre) : undefined)
  return {
    page,
    sort_by: sort,
    include_adult: false,
    include_video: false,
    with_genres: f.kids ? [withGenres, isMovie ? '16|10751' : '10762|10751|16'].filter(Boolean).join(',') : withGenres,
    without_genres: f.withoutGenres,
    [isMovie ? 'primary_release_year' : 'first_air_date_year']: f.year,
    [isMovie ? 'primary_release_date.lte' : 'first_air_date.lte']: f.releasedBefore,
    'vote_average.gte': f.minRating,
    // Rating sorts are meaningless without a vote floor.
    'vote_count.gte': f.minVotes ?? (sort.startsWith('vote_average') || f.minRating ? 150 : undefined),
    'with_runtime.lte': f.maxRuntime,
    'with_runtime.gte': f.minRuntime,
    certification_country: f.kids && isMovie ? 'US' : undefined,
    'certification.lte': f.kids && isMovie ? 'PG' : undefined,
  }
}

export async function discover(
  type: MediaType,
  filters: DiscoverFilters,
  page = 1,
  signal?: Signal,
): Promise<Paged<TitleSummary>> {
  const params = discoverParams(type, filters, page)
  if (type === 'movie') {
    const raw = await tmdbGet('/discover/movie', params, movieListSchema, signal)
    return toPaged(raw, raw.results.map(fromMovie).filter((t) => keepTitle(t, filters)))
  }
  const raw = await tmdbGet('/discover/tv', params, tvListSchema, signal)
  return toPaged(raw, raw.results.map(fromTv).filter((t) => keepTitle(t, filters)))
}

export async function searchMulti(query: string, kids = false, signal?: Signal): Promise<SearchResults> {
  const q = query.trim()
  const raw = await tmdbGet('/search/multi', { query: q, include_adult: false, page: 1 }, multiListSchema, signal)
  const movies: TitleSummary[] = []
  const series: TitleSummary[] = []
  const people: PersonSummary[] = []
  const lower = q.toLowerCase()
  for (const o of originalItems) {
    if (o.name.toLowerCase().includes(lower)) series.push(fromTv(o))
  }
  for (const r of raw.results) {
    if (!r) continue
    if (r.media_type === 'person') {
      if (!kids && (config.useMocks || r.profile_path)) people.push(fromPerson(r))
      continue
    }
    const t = fromMulti(r)
    if (!t || !keepTitle(t, { kids })) continue
    ;(t.mediaType === 'movie' ? movies : series).push(t)
  }
  return { movies, series, people, totalResults: movies.length + series.length + people.length }
}

export async function getMovieDetail(id: number, signal?: Signal) {
  const raw = await tmdbGet(
    `/movie/${id}`,
    { append_to_response: 'videos,credits,similar,recommendations,release_dates,watch/providers' },
    movieDetailSchema,
    signal,
  )
  return movieDetail(raw)
}

export async function getTvDetail(id: number, signal?: Signal) {
  if (isOriginalId(id)) {
    const local = originalTv[id]
    if (!local) throw new TmdbError('Not found', 404, 'http')
    return tvDetail(tvDetailSchema.parse(local), true)
  }
  const raw = await tmdbGet(
    `/tv/${id}`,
    { append_to_response: 'videos,credits,similar,recommendations,content_ratings,watch/providers' },
    tvDetailSchema,
    signal,
  )
  return tvDetail(raw)
}

export async function getSeason(id: number, season: number, signal?: Signal) {
  if (isOriginalId(id)) {
    const local = originalSeasons[id]?.[season]
    if (!local) throw new TmdbError('Not found', 404, 'http')
    return seasonSchema.parse(local)
  }
  return tmdbGet(`/tv/${id}/season/${season}`, {}, seasonSchema, signal)
}

export async function getPerson(id: number, signal?: Signal) {
  const raw = await tmdbGet(`/person/${id}`, { append_to_response: 'combined_credits' }, personDetailSchema, signal)
  return personDetail(raw)
}

export function getDetail(type: MediaType, id: number, signal?: Signal) {
  return type === 'movie' ? getMovieDetail(id, signal) : getTvDetail(id, signal)
}

/** Dipflix Originals as list items, for the Free on Dipflix row. */
export function originalSummaries(): TitleSummary[] {
  return originalItems.map(fromTv)
}
