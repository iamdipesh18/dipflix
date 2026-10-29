import type { CastMember, Genre, ProviderRegion, SeasonSummary, Video } from './schemas'

export type MediaType = 'movie' | 'tv'

/** The shape every card, row and grid works with, regardless of movie or series. */
export interface TitleSummary {
  id: number
  mediaType: MediaType
  title: string
  overview: string
  posterPath: string | null
  backdropPath: string | null
  date: string
  year: string
  rating: number
  voteCount: number
  genreIds: number[]
  popularity: number
}

export interface PersonSummary {
  id: number
  name: string
  profilePath: string | null
  department: string
  knownFor: string[]
}

export interface TitleDetail extends TitleSummary {
  tagline: string
  runtime: number | null
  genres: Genre[]
  status: string
  certification: string
  originalLanguage: string
  cast: CastMember[]
  /** Directors for films, creators for series. */
  makers: { id: number; name: string }[]
  videos: Video[]
  providers: ProviderRegion | null
  similar: TitleSummary[]
  recommendations: TitleSummary[]
  movie?: { budget: number; revenue: number }
  tv?: {
    seasons: SeasonSummary[]
    numberOfSeasons: number
    numberOfEpisodes: number
    networks: { id: number; name: string }[]
    lastAirDate: string
  }
  /** True for Dipflix Originals that are defined locally rather than on TMDB. */
  isOriginal?: boolean
}

export interface PersonDetail {
  id: number
  name: string
  biography: string
  birthday: string
  deathday: string
  placeOfBirth: string
  profilePath: string | null
  department: string
  credits: (TitleSummary & { character: string })[]
}

export interface Paged<T> {
  page: number
  totalPages: number
  totalResults: number
  results: T[]
}

export interface SearchResults {
  movies: TitleSummary[]
  series: TitleSummary[]
  people: PersonSummary[]
  totalResults: number
}

export interface DiscoverFilters {
  genre?: number
  /** Raw TMDB with_genres value (supports "," for AND and "|" for OR). */
  withGenres?: string
  withoutGenres?: string
  year?: number
  sort?: string
  minRating?: number
  maxRuntime?: number
  minRuntime?: number
  releasedBefore?: string
  minVotes?: number
  /** Kids profiles restrict results to family-friendly certifications. */
  kids?: boolean
}
