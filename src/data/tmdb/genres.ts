import type { Genre } from './schemas'

/** TMDB's genre ids. Used as a fallback until the genre list endpoints load, and by demo data. */
export const MOVIE_GENRES: Genre[] = [
  { id: 28, name: 'Action' },
  { id: 12, name: 'Adventure' },
  { id: 16, name: 'Animation' },
  { id: 35, name: 'Comedy' },
  { id: 80, name: 'Crime' },
  { id: 99, name: 'Documentary' },
  { id: 18, name: 'Drama' },
  { id: 10751, name: 'Family' },
  { id: 14, name: 'Fantasy' },
  { id: 36, name: 'History' },
  { id: 27, name: 'Horror' },
  { id: 10402, name: 'Music' },
  { id: 9648, name: 'Mystery' },
  { id: 10749, name: 'Romance' },
  { id: 878, name: 'Science Fiction' },
  { id: 10770, name: 'TV Movie' },
  { id: 53, name: 'Thriller' },
  { id: 10752, name: 'War' },
  { id: 37, name: 'Western' },
]

export const TV_GENRES: Genre[] = [
  { id: 10759, name: 'Action & Adventure' },
  { id: 16, name: 'Animation' },
  { id: 35, name: 'Comedy' },
  { id: 80, name: 'Crime' },
  { id: 99, name: 'Documentary' },
  { id: 18, name: 'Drama' },
  { id: 10751, name: 'Family' },
  { id: 10762, name: 'Kids' },
  { id: 9648, name: 'Mystery' },
  { id: 10763, name: 'News' },
  { id: 10764, name: 'Reality' },
  { id: 10765, name: 'Sci-Fi & Fantasy' },
  { id: 10766, name: 'Soap' },
  { id: 10767, name: 'Talk' },
  { id: 10768, name: 'War & Politics' },
  { id: 37, name: 'Western' },
]

const allGenres = new Map<number, string>([...MOVIE_GENRES, ...TV_GENRES].map((g) => [g.id, g.name]))

export function genreName(id: number): string {
  return allGenres.get(id) ?? ''
}

export interface Mood {
  id: string
  label: string
  emoji: string
  mediaType: 'movie'
  filters: {
    withGenres?: string
    withoutGenres?: string
    maxRuntime?: number
    minRuntime?: number
    minRating?: number
    minVotes?: number
    releasedBefore?: string
    sort?: string
  }
}

/** Mood and time chips on Home (plan section 4), mapped to TMDB discover filters. */
export const MOODS: Mood[] = [
  {
    id: 'under-90',
    label: 'Under 90 minutes',
    emoji: '⏱️',
    mediaType: 'movie',
    filters: { maxRuntime: 90, minRuntime: 60, minVotes: 200 },
  },
  {
    id: 'feel-good',
    label: 'Feel-good',
    emoji: '☀️',
    mediaType: 'movie',
    filters: { withGenres: '35|10751', withoutGenres: '27,53', minRating: 6.5, minVotes: 300 },
  },
  {
    id: 'mind-bending',
    label: 'Mind-bending',
    emoji: '🌀',
    mediaType: 'movie',
    filters: { withGenres: '878|9648', minRating: 7, minVotes: 500 },
  },
  {
    id: 'date-night',
    label: 'Date night',
    emoji: '🍷',
    mediaType: 'movie',
    filters: { withGenres: '10749', minRating: 6.5, minVotes: 300 },
  },
  {
    id: 'edge-of-seat',
    label: 'Edge of your seat',
    emoji: '⚡',
    mediaType: 'movie',
    filters: { withGenres: '53|28', minRating: 6.8, minVotes: 500 },
  },
  {
    id: 'classics',
    label: 'Old-school classics',
    emoji: '🎞️',
    mediaType: 'movie',
    filters: { releasedBefore: '1975-12-31', minVotes: 100, sort: 'vote_average.desc' },
  },
]
