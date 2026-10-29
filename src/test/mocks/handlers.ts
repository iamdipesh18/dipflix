import { http, HttpResponse, delay } from 'msw'
import { MOVIE_GENRES, TV_GENRES } from '@/data/tmdb/genres'
import {
  mockById,
  mockMovies,
  mockPeople,
  mockPersonById,
  mockProviders,
  mockSeries,
  personIdByName,
  type MockTitle,
} from './catalog'

/**
 * MSW handlers that answer every TMDB endpoint Dipflix uses from the demo
 * catalog. Used by unit/component tests and by demo mode in the browser.
 */
const BASE = '*/3'
const PAGE_SIZE = 20
const TODAY = '2026-10-24'

const notFound = () =>
  HttpResponse.json({ success: false, status_code: 34, status_message: 'The resource you requested could not be found.' }, { status: 404 })

function listItem(t: MockTitle) {
  const common = {
    id: t.id,
    overview: t.overview,
    poster_path: t.poster ?? null,
    backdrop_path: t.backdrop ?? null,
    vote_average: t.rating,
    vote_count: t.votes,
    popularity: t.popularity,
    genre_ids: t.genres,
    original_language: 'en',
    adult: false,
  }
  return t.mediaType === 'movie'
    ? { ...common, title: t.title, release_date: t.date }
    : { ...common, name: t.title, first_air_date: t.date }
}

function page(items: MockTitle[], pageNum: number, withType = false) {
  const total = items.length
  const slice = items.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE)
  return {
    page: pageNum,
    total_pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    total_results: total,
    results: slice.map((t) => (withType ? { ...listItem(t), media_type: t.mediaType } : listItem(t))),
  }
}

const byPopularity = (a: MockTitle, b: MockTitle) => b.popularity - a.popularity
const byRating = (a: MockTitle, b: MockTitle) => b.rating - a.rating

function matchesGenres(t: MockTitle, expr: string | null) {
  if (!expr) return true
  return expr.split(',').every((andPart) => andPart.split('|').some((g) => t.genres.includes(Number(g))))
}

function excludesGenres(t: MockTitle, expr: string | null) {
  if (!expr) return true
  return !expr.split(/[,|]/).some((g) => t.genres.includes(Number(g)))
}

function discover(items: MockTitle[], url: URL) {
  const p = url.searchParams
  const num = (k: string) => (p.get(k) ? Number(p.get(k)) : null)
  const year = num('primary_release_year') ?? num('first_air_date_year')
  const before = p.get('primary_release_date.lte') ?? p.get('first_air_date.lte')
  const minRating = num('vote_average.gte')
  const minVotes = num('vote_count.gte')
  const maxRuntime = num('with_runtime.lte')
  const minRuntime = num('with_runtime.gte')
  let out = items.filter(
    (t) =>
      matchesGenres(t, p.get('with_genres')) &&
      excludesGenres(t, p.get('without_genres')) &&
      (year == null || t.date.startsWith(String(year))) &&
      (before == null || t.date <= before) &&
      (minRating == null || t.rating >= minRating) &&
      (minVotes == null || t.votes >= Math.min(minVotes, 100)) &&
      (maxRuntime == null || t.runtime <= maxRuntime) &&
      (minRuntime == null || t.runtime >= minRuntime),
  )
  const sort = p.get('sort_by') ?? 'popularity.desc'
  const [field, dir] = sort.split('.') as [string, string]
  const cmp: Record<string, (a: MockTitle, b: MockTitle) => number> = {
    popularity: (a, b) => a.popularity - b.popularity,
    vote_average: (a, b) => a.rating - b.rating,
    primary_release_date: (a, b) => a.date.localeCompare(b.date),
    first_air_date: (a, b) => a.date.localeCompare(b.date),
    title: (a, b) => a.title.localeCompare(b.title),
    name: (a, b) => a.title.localeCompare(b.title),
  }
  const c = cmp[field] ?? cmp.popularity!
  out = [...out].sort((a, b) => (dir === 'asc' ? c(a, b) : c(b, a)))
  return out
}

function credits(t: MockTitle) {
  return {
    cast: (t.cast ?? []).map((name, i) => ({
      id: personIdByName.get(name)!,
      name,
      character: i === 0 ? 'Lead' : 'Supporting role',
      profile_path: null,
      order: i,
    })),
    crew: t.maker ? [{ id: 6000000 + t.id, name: t.maker, job: t.mediaType === 'movie' ? 'Director' : 'Creator', department: 'Directing' }] : [],
  }
}

function videos(t: MockTitle) {
  return {
    results: t.youtube
      ? [{ id: `v${t.id}`, key: t.youtube, name: `${t.title} (official upload)`, site: 'YouTube', type: 'Trailer', official: true, published_at: t.date }]
      : [],
  }
}

function similar(t: MockTitle, pool: MockTitle[]) {
  const items = pool
    .filter((x) => x.id !== t.id && x.genres.some((g) => t.genres.includes(g)))
    .sort(byPopularity)
    .slice(0, 12)
  return page(items, 1)
}

function seasonEpisodes(t: MockTitle, n: number) {
  const count = 6 + ((t.id + n) % 5)
  return Array.from({ length: count }, (_, i) => ({
    id: t.id * 1000 + n * 50 + i,
    episode_number: i + 1,
    season_number: n,
    name: i === 0 ? (n === 1 ? 'Pilot' : `Chapter ${n}.1`) : `Chapter ${n}.${i + 1}`,
    overview: `Episode ${i + 1} of season ${n} of ${t.title}. ${t.overview}`,
    still_path: null,
    runtime: t.runtime,
    air_date: `${Number(t.date.slice(0, 4)) + n - 1}-0${1 + (i % 9)}-1${i % 9}`,
    vote_average: Math.round((t.rating - 0.5 + ((i * 7) % 10) / 10) * 10) / 10,
  }))
}

export const handlers = [
  http.get(`${BASE}/genre/movie/list`, () => HttpResponse.json({ genres: MOVIE_GENRES })),
  http.get(`${BASE}/genre/tv/list`, () => HttpResponse.json({ genres: TV_GENRES })),

  http.get(`${BASE}/trending/all/week`, ({ request }) => {
    const n = Number(new URL(request.url).searchParams.get('page') ?? 1)
    const mixed = [...mockMovies.slice(0, 40), ...mockSeries.slice(0, 20)].sort(
      (a, b) => ((b.id * 31) % 97) - ((a.id * 31) % 97) + (b.popularity - a.popularity) / 50,
    )
    return HttpResponse.json(page(mixed, n, true))
  }),

  http.get(`${BASE}/movie/:list`, ({ params, request }) => {
    const list = String(params.list)
    const n = Number(new URL(request.url).searchParams.get('page') ?? 1)
    if (/^\d+$/.test(list)) return undefined // handled by detail below
    switch (list) {
      case 'popular':
        return HttpResponse.json(page([...mockMovies].sort(byPopularity), n))
      case 'top_rated':
        return HttpResponse.json(page([...mockMovies].filter((m) => m.votes > 300).sort(byRating), n))
      case 'now_playing':
        return HttpResponse.json(page(mockMovies.filter((m) => m.date >= '2019').sort(byPopularity), n))
      case 'upcoming':
        return HttpResponse.json(
          page(
            mockMovies.filter((m) => m.date >= '2021').sort((a, b) => b.date.localeCompare(a.date)),
            n,
          ),
        )
      default:
        return notFound()
    }
  }),

  http.get(`${BASE}/movie/:id`, async ({ params }) => {
    const t = mockById.get(`movie:${params.id}`)
    if (!t) return notFound()
    await delay(120)
    return HttpResponse.json({
      ...listItem(t),
      genres: t.genres.map((id) => MOVIE_GENRES.find((g) => g.id === id)).filter(Boolean),
      tagline: t.tagline ?? '',
      runtime: t.runtime,
      status: t.date > TODAY ? 'Post Production' : 'Released',
      budget: 0,
      revenue: 0,
      videos: videos(t),
      credits: credits(t),
      similar: similar(t, mockMovies),
      recommendations: page(mockMovies.filter((m) => m.id !== t.id && Math.abs(m.popularity - t.popularity) < 60).slice(0, 12), 1),
      release_dates: { results: [{ iso_3166_1: 'US', release_dates: [{ certification: t.genres.includes(10751) ? 'PG' : 'PG-13' }] }] },
      'watch/providers': { results: mockProviders(t) },
    })
  }),

  http.get(`${BASE}/tv/:list`, ({ params, request }) => {
    const list = String(params.list)
    const n = Number(new URL(request.url).searchParams.get('page') ?? 1)
    if (/^\d+$/.test(list)) return undefined
    switch (list) {
      case 'popular':
        return HttpResponse.json(page([...mockSeries].sort(byPopularity), n))
      case 'top_rated':
        return HttpResponse.json(page([...mockSeries].filter((m) => m.votes > 300).sort(byRating), n))
      case 'on_the_air':
        return HttpResponse.json(page(mockSeries.filter((s) => s.date >= '2015').sort(byPopularity), n))
      default:
        return notFound()
    }
  }),

  http.get(`${BASE}/tv/:id/season/:n`, async ({ params }) => {
    const t = mockById.get(`tv:${params.id}`)
    const n = Number(params.n)
    if (!t || n < 1 || n > (t.seasons ?? 1)) return notFound()
    await delay(150)
    return HttpResponse.json({
      id: t.id * 10 + n,
      name: `Season ${n}`,
      season_number: n,
      overview: '',
      poster_path: null,
      air_date: `${Number(t.date.slice(0, 4)) + n - 1}-01-10`,
      episodes: seasonEpisodes(t, n),
    })
  }),

  http.get(`${BASE}/tv/:id`, async ({ params }) => {
    const t = mockById.get(`tv:${params.id}`)
    if (!t) return notFound()
    await delay(120)
    const seasons = t.seasons ?? 1
    return HttpResponse.json({
      ...listItem(t),
      genres: t.genres.map((id) => TV_GENRES.find((g) => g.id === id)).filter(Boolean),
      tagline: '',
      status: 'Returning Series',
      last_air_date: `${Number(t.date.slice(0, 4)) + seasons - 1}-06-01`,
      episode_run_time: [t.runtime],
      number_of_seasons: seasons,
      number_of_episodes: Array.from({ length: seasons }, (_, i) => seasonEpisodes(t, i + 1).length).reduce((a, b) => a + b, 0),
      seasons: Array.from({ length: seasons }, (_, i) => ({
        id: t.id * 10 + i + 1,
        season_number: i + 1,
        name: `Season ${i + 1}`,
        episode_count: seasonEpisodes(t, i + 1).length,
        poster_path: null,
        air_date: `${Number(t.date.slice(0, 4)) + i}-01-10`,
        overview: '',
      })),
      created_by: t.maker ? [{ id: 6000000 + t.id, name: t.maker }] : [],
      networks: [{ id: 1, name: 'Demo Network', logo_path: null }],
      videos: videos(t),
      credits: credits(t),
      similar: similar(t, mockSeries),
      recommendations: page(mockSeries.filter((m) => m.id !== t.id).slice(0, 10), 1),
      content_ratings: { results: [{ iso_3166_1: 'US', rating: t.genres.includes(10762) ? 'TV-Y' : 'TV-14' }] },
      'watch/providers': { results: mockProviders(t) },
    })
  }),

  http.get(`${BASE}/discover/movie`, async ({ request }) => {
    const url = new URL(request.url)
    await delay(100)
    return HttpResponse.json(page(discover(mockMovies, url), Number(url.searchParams.get('page') ?? 1)))
  }),

  http.get(`${BASE}/discover/tv`, async ({ request }) => {
    const url = new URL(request.url)
    await delay(100)
    return HttpResponse.json(page(discover(mockSeries, url), Number(url.searchParams.get('page') ?? 1)))
  }),

  http.get(`${BASE}/search/multi`, async ({ request }) => {
    const q = (new URL(request.url).searchParams.get('query') ?? '').trim().toLowerCase()
    await delay(150)
    if (q === 'servererror') return HttpResponse.json({ status_message: 'Internal error' }, { status: 500 })
    const titles = [...mockMovies, ...mockSeries]
      .filter((t) => t.title.toLowerCase().includes(q))
      .sort(byPopularity)
      .slice(0, 20)
      .map((t) => ({ ...listItem(t), media_type: t.mediaType }))
    const people = mockPeople
      .filter((p) => p.name.toLowerCase().includes(q))
      .slice(0, 8)
      .map((p) => ({
        id: p.id,
        name: p.name,
        media_type: 'person',
        profile_path: null,
        known_for_department: 'Acting',
        popularity: p.credits.length,
        known_for: p.credits.slice(0, 3).map((c) => ({ title: mockById.get(c.key)?.title })),
      }))
    const results = [...titles, ...people]
    return HttpResponse.json({ page: 1, total_pages: 1, total_results: results.length, results })
  }),

  http.get(`${BASE}/person/:id`, async ({ params }) => {
    const p = mockPersonById.get(Number(params.id))
    if (!p) return notFound()
    await delay(100)
    return HttpResponse.json({
      id: p.id,
      name: p.name,
      biography: '',
      birthday: null,
      deathday: null,
      place_of_birth: null,
      profile_path: null,
      known_for_department: 'Acting',
      combined_credits: {
        cast: p.credits
          .map((c) => {
            const t = mockById.get(c.key)
            return t ? { ...listItem(t), media_type: t.mediaType, character: c.character } : null
          })
          .filter(Boolean),
      },
    })
  }),
]
