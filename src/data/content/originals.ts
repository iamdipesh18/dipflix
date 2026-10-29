/**
 * Dipflix Originals: titles defined locally instead of on TMDB. They use the
 * TMDB response shape so they flow through the same schemas and screens.
 * Ids from 900000 upward are reserved for originals.
 */
export const ORIGINALS_ID_MIN = 900000

export function isOriginalId(id: number) {
  return id >= ORIGINALS_ID_MIN
}

const thumb = (identifier: string) => `https://archive.org/services/img/${identifier}`

const credit = 'Blender Foundation open movies, licensed CC BY 3.0'

const s1 = [
  {
    id: 9000011,
    episode_number: 1,
    season_number: 1,
    name: 'Llama Drama',
    overview:
      'Koro the llama wants the grass on the other side of the fence, and he will try anything to get there.',
    still_path: thumb('Caminandes1LlamaDrama'),
    runtime: 2,
    air_date: '2013-01-15',
    vote_average: 7.1,
  },
  {
    id: 9000013,
    episode_number: 2,
    season_number: 1,
    name: 'Llamigos',
    overview: 'Winter has come. Koro meets Oti, a pesky penguin, and both want the same berries.',
    still_path: thumb('CaminandesLlamigos'),
    runtime: 3,
    air_date: '2016-01-26',
    vote_average: 7.5,
  },
]

const s2 = [
  {
    id: 9000021,
    episode_number: 1,
    season_number: 2,
    name: 'Elephants Dream',
    overview:
      'Emo and Proog wander a vast mechanical world where nothing is quite what it seems. The first open movie.',
    still_path: thumb('ElephantsDream'),
    runtime: 11,
    air_date: '2006-03-24',
    vote_average: 6.4,
  },
  {
    id: 9000022,
    episode_number: 2,
    season_number: 2,
    name: 'Big Buck Bunny',
    overview: 'A gentle giant rabbit takes comic revenge on three bullying rodents.',
    still_path: thumb('BigBuckBunny_124'),
    runtime: 10,
    air_date: '2008-05-30',
    vote_average: 6.8,
  },
  {
    id: 9000023,
    episode_number: 3,
    season_number: 2,
    name: 'Sintel',
    overview: 'A lonely young woman searches the world for the baby dragon she once rescued.',
    still_path: thumb('Sintel'),
    runtime: 15,
    air_date: '2010-09-27',
    vote_average: 7.6,
  },
  {
    id: 9000024,
    episode_number: 4,
    season_number: 2,
    name: 'Tears of Steel',
    overview:
      'In a future Amsterdam, scientists and warriors try to rescue the world from destructive robots.',
    still_path: null,
    runtime: 12,
    air_date: '2012-09-26',
    vote_average: 6.2,
  },
]

export const originalSeasons: Record<number, Record<number, unknown>> = {
  900001: {
    1: {
      id: 9000010,
      name: 'Koro the Llama',
      season_number: 1,
      overview: 'Short comedies about Koro, a llama with a one-track mind.',
      poster_path: thumb('CaminandesLlamigos'),
      air_date: '2013-01-15',
      episodes: s1,
    },
    2: {
      id: 9000020,
      name: 'Open Movie Classics',
      season_number: 2,
      overview: 'The landmark films that proved a community could make cinema in the open.',
      poster_path: thumb('Sintel'),
      air_date: '2006-03-24',
      episodes: s2,
    },
  },
}

export const originalTv: Record<number, Record<string, unknown>> = {
  900001: {
    id: 900001,
    name: 'Open Movie Anthology',
    tagline: 'Made in the open. Free to watch.',
    overview:
      'A Dipflix Original anthology of the Blender Foundation open movies: short, beautifully animated films whose every frame, model and line of code was released for anyone to use. Season one follows Koro the llama; season two collects the landmark open films.',
    poster_path: thumb('CaminandesLlamigos'),
    backdrop_path: thumb('Sintel'),
    first_air_date: '2006-03-24',
    last_air_date: '2016-01-26',
    vote_average: 7.4,
    vote_count: 812,
    popularity: 120,
    original_language: 'en',
    status: 'Ended',
    episode_run_time: [8],
    number_of_seasons: 2,
    number_of_episodes: 6,
    genres: [
      { id: 16, name: 'Animation' },
      { id: 10751, name: 'Family' },
      { id: 10765, name: 'Sci-Fi & Fantasy' },
    ],
    genre_ids: [16, 10751, 10765],
    created_by: [{ id: 990001, name: 'Blender Foundation' }],
    networks: [{ id: 990002, name: 'Dipflix Originals', logo_path: null }],
    seasons: [
      {
        id: 9000010,
        season_number: 1,
        name: 'Koro the Llama',
        episode_count: 2,
        poster_path: thumb('CaminandesLlamigos'),
        air_date: '2013-01-15',
        overview: '',
      },
      {
        id: 9000020,
        season_number: 2,
        name: 'Open Movie Classics',
        episode_count: 4,
        poster_path: thumb('Sintel'),
        air_date: '2006-03-24',
        overview: '',
      },
    ],
    videos: {
      results: [
        {
          id: 'orig-trailer-1',
          key: 'eRsGyueVLvQ',
          name: 'Sintel (full film, Blender Foundation)',
          site: 'YouTube',
          type: 'Trailer',
          official: true,
          published_at: '2010-09-30',
        },
      ],
    },
    credits: {
      cast: [
        { id: 990011, name: 'Halina Reijn', character: 'Sintel (voice)', profile_path: null, order: 0 },
        { id: 990012, name: 'Tygo Gernandt', character: 'Proog (voice)', profile_path: null, order: 1 },
        { id: 990013, name: 'Cas Jansen', character: 'Emo (voice)', profile_path: null, order: 2 },
      ],
      crew: [],
    },
    'watch/providers': { results: {} },
    similar: { page: 1, total_pages: 1, total_results: 0, results: [] },
    recommendations: { page: 1, total_pages: 1, total_results: 0, results: [] },
    content_ratings: { results: [{ iso_3166_1: 'US', rating: 'TV-Y7' }] },
    credit,
  },
}

/** List-item shapes for rows and search. */
export const originalItems = Object.values(originalTv).map((t) => ({
  id: t.id as number,
  name: t.name as string,
  overview: t.overview as string,
  poster_path: t.poster_path as string,
  backdrop_path: t.backdrop_path as string,
  first_air_date: t.first_air_date as string,
  vote_average: t.vote_average as number,
  vote_count: t.vote_count as number,
  popularity: t.popularity as number,
  genre_ids: t.genre_ids as number[],
  original_language: 'en',
}))
