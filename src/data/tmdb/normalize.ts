import { config } from '@/config'
import { yearOf } from '@/lib/format'
import type {
  MovieDetailRaw,
  MovieItem,
  MultiItem,
  PersonDetailRaw,
  PersonItem,
  TvDetailRaw,
  TvItem,
} from './schemas'
import type { PersonDetail, PersonSummary, TitleDetail, TitleSummary } from './types'

export function fromMovie(m: MovieItem): TitleSummary {
  return {
    id: m.id,
    mediaType: 'movie',
    title: m.title,
    overview: m.overview,
    posterPath: m.poster_path,
    backdropPath: m.backdrop_path,
    date: m.release_date,
    year: yearOf(m.release_date),
    rating: m.vote_average,
    voteCount: m.vote_count,
    genreIds: m.genre_ids,
    popularity: m.popularity,
  }
}

export function fromTv(t: TvItem): TitleSummary {
  return {
    id: t.id,
    mediaType: 'tv',
    title: t.name,
    overview: t.overview,
    posterPath: t.poster_path,
    backdropPath: t.backdrop_path,
    date: t.first_air_date,
    year: yearOf(t.first_air_date),
    rating: t.vote_average,
    voteCount: t.vote_count,
    genreIds: t.genre_ids,
    popularity: t.popularity,
  }
}

export function fromPerson(p: PersonItem): PersonSummary {
  return {
    id: p.id,
    name: p.name,
    profilePath: p.profile_path,
    department: p.known_for_department,
    knownFor: p.known_for.map((k) => k.title ?? k.name ?? '').filter(Boolean).slice(0, 3),
  }
}

export function fromMulti(item: MultiItem): TitleSummary | null {
  if (item.media_type === 'movie') return fromMovie(item)
  if (item.media_type === 'tv') return fromTv(item)
  return null
}

const KIDS_GENRES = new Set([16, 10751, 10762])

/** Drops adult titles always, and poster-less titles when talking to the real TMDB. */
export function keepTitle(t: TitleSummary, opts: { kids?: boolean } = {}): boolean {
  if (!config.useMocks && !t.posterPath) return false
  if (opts.kids && !t.genreIds.some((g) => KIDS_GENRES.has(g))) return false
  return true
}

function usCertification(m: MovieDetailRaw): string {
  const us = m.release_dates?.results.find((r) => r.iso_3166_1 === config.tmdb.region)
  return us?.release_dates.map((d) => d.certification).find(Boolean) ?? ''
}

function region<T>(results: Record<string, T> | undefined): T | null {
  if (!results) return null
  return results[config.tmdb.region] ?? null
}

export function movieDetail(m: MovieDetailRaw): TitleDetail {
  const base = fromMovie({ ...m, genre_ids: m.genres.map((g) => g.id) })
  return {
    ...base,
    tagline: m.tagline,
    runtime: m.runtime ?? null,
    genres: m.genres,
    status: m.status,
    certification: usCertification(m),
    originalLanguage: m.original_language,
    cast: (m.credits?.cast ?? []).slice(0, 24),
    makers: (m.credits?.crew ?? [])
      .filter((c) => c.job === 'Director')
      .map((c) => ({ id: c.id, name: c.name })),
    videos: m.videos?.results ?? [],
    providers: region(m['watch/providers']?.results),
    similar: (m.similar?.results ?? []).map(fromMovie).filter((t) => keepTitle(t)),
    recommendations: (m.recommendations?.results ?? []).map(fromMovie).filter((t) => keepTitle(t)),
    movie: { budget: m.budget, revenue: m.revenue },
  }
}

export function tvDetail(t: TvDetailRaw, isOriginal = false): TitleDetail {
  const base = fromTv({ ...t, genre_ids: t.genres.map((g) => g.id) })
  const runtime = t.episode_run_time.length ? t.episode_run_time[0]! : null
  return {
    ...base,
    tagline: t.tagline,
    runtime,
    genres: t.genres,
    status: t.status,
    certification:
      t.content_ratings?.results.find((r) => r.iso_3166_1 === config.tmdb.region)?.rating ?? '',
    originalLanguage: t.original_language,
    cast: (t.credits?.cast ?? []).slice(0, 24),
    makers: t.created_by,
    videos: t.videos?.results ?? [],
    providers: region(t['watch/providers']?.results),
    similar: (t.similar?.results ?? []).map(fromTv).filter((x) => keepTitle(x)),
    recommendations: (t.recommendations?.results ?? []).map(fromTv).filter((x) => keepTitle(x)),
    tv: {
      // Season 0 is "Specials"; list it last.
      seasons: [...t.seasons].sort(
        (a, b) => (a.season_number || 999) - (b.season_number || 999),
      ),
      numberOfSeasons: t.number_of_seasons,
      numberOfEpisodes: t.number_of_episodes,
      networks: t.networks.map((n) => ({ id: n.id, name: n.name })),
      lastAirDate: t.last_air_date,
    },
    isOriginal,
  }
}

export function personDetail(p: PersonDetailRaw): PersonDetail {
  const credits = (p.combined_credits?.cast ?? [])
    .filter((c): c is NonNullable<typeof c> => c != null)
    .map((c) => ({ ...(c.media_type === 'movie' ? fromMovie(c) : fromTv(c)), character: c.character }))
    .filter((c) => keepTitle(c))
  // Same title can appear several times (multiple roles); keep the most popular entry once.
  const seen = new Set<string>()
  const unique = credits
    .sort((a, b) => b.popularity - a.popularity)
    .filter((c) => {
      const k = `${c.mediaType}:${c.id}`
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
  return {
    id: p.id,
    name: p.name,
    biography: p.biography,
    birthday: p.birthday,
    deathday: p.deathday,
    placeOfBirth: p.place_of_birth,
    profilePath: p.profile_path,
    department: p.known_for_department,
    credits: unique,
  }
}
