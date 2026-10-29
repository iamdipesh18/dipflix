import { z } from '@/lib/zod'

/**
 * Zod schemas for the TMDB responses Dipflix reads. They are deliberately
 * lenient (TMDB returns nulls freely) and strip fields we never use.
 */

const str = z.pipe(z.nullish(z.string()), z.transform((v) => v ?? ''))
const num = z.pipe(z.nullish(z.number()), z.transform((v) => v ?? 0))
const path = z.pipe(z.nullish(z.string()), z.transform((v) => v ?? null))

export const genreSchema = z.object({ id: z.number(), name: z.string() })
export const genreListSchema = z.object({ genres: z.array(genreSchema) })

const baseItem = {
  id: z.number(),
  overview: str,
  poster_path: path,
  backdrop_path: path,
  vote_average: num,
  vote_count: num,
  popularity: num,
  genre_ids: z.pipe(z.nullish(z.array(z.number())), z.transform((v) => v ?? [])),
  original_language: str,
  adult: z.nullish(z.boolean()),
}

export const movieItemSchema = z.object({
  ...baseItem,
  title: z.string(),
  release_date: str,
})

export const tvItemSchema = z.object({
  ...baseItem,
  name: z.string(),
  first_air_date: str,
})

export const personItemSchema = z.object({
  id: z.number(),
  name: z.string(),
  profile_path: path,
  known_for_department: str,
  popularity: num,
  known_for: z.pipe(
    z.nullish(z.array(z.looseObject({ title: z.nullish(z.string()), name: z.nullish(z.string()) }))),
    z.transform((v) => v ?? []),
  ),
})

export const multiItemSchema = z.discriminatedUnion('media_type', [
  z.extend(movieItemSchema, { media_type: z.literal('movie') }),
  z.extend(tvItemSchema, { media_type: z.literal('tv') }),
  z.extend(personItemSchema, { media_type: z.literal('person') }),
])

/** Unknown media types in /trending and /search/multi are dropped instead of failing the whole page. */
const lenientMultiItem = z.pipe(
  z.unknown(),
  z.transform((v) => {
    const r = multiItemSchema.safeParse(v)
    return r.success ? r.data : null
  }),
)

export function paged<T extends z.ZodMiniType>(item: T) {
  return z.object({
    page: z.number(),
    total_pages: z.number(),
    total_results: z.number(),
    results: z.array(item),
  })
}

export const movieListSchema = paged(movieItemSchema)
export const tvListSchema = paged(tvItemSchema)
export const multiListSchema = paged(lenientMultiItem)

export const videoSchema = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
  site: z.string(),
  type: z.string(),
  official: z.nullish(z.boolean()),
  published_at: str,
})

const castSchema = z.object({
  id: z.number(),
  name: z.string(),
  character: str,
  profile_path: path,
  order: num,
})

const crewSchema = z.object({
  id: z.number(),
  name: z.string(),
  job: str,
  department: str,
})

const providerSchema = z.object({
  provider_id: z.number(),
  provider_name: z.string(),
  logo_path: path,
  display_priority: num,
})

const providerRegionSchema = z.object({
  link: str,
  flatrate: z.optional(z.array(providerSchema)),
  rent: z.optional(z.array(providerSchema)),
  buy: z.optional(z.array(providerSchema)),
  free: z.optional(z.array(providerSchema)),
  ads: z.optional(z.array(providerSchema)),
})

const appended = {
  videos: z.optional(z.object({ results: z.array(videoSchema) })),
  credits: z.optional(z.object({ cast: z.array(castSchema), crew: z._default(z.optional(z.array(crewSchema)), []) })),
  'watch/providers': z.optional(z.object({ results: z.record(z.string(), providerRegionSchema) })),
}

export const movieDetailSchema = z.object({
  ...baseItem,
  genre_ids: z.optional(z.array(z.number())),
  title: z.string(),
  release_date: str,
  tagline: str,
  runtime: z.nullish(z.number()),
  status: str,
  budget: num,
  revenue: num,
  imdb_id: z.nullish(z.string()),
  genres: z._default(z.array(genreSchema), []),
  ...appended,
  similar: z.optional(movieListSchema),
  recommendations: z.optional(movieListSchema),
  release_dates: z.optional(
    z.object({
      results: z.array(
        z.object({
          iso_3166_1: z.string(),
          release_dates: z.array(z.object({ certification: str })),
        }),
      ),
    }),
  ),
})

export const seasonSummarySchema = z.object({
  id: z.number(),
  season_number: z.number(),
  name: z.string(),
  episode_count: num,
  poster_path: path,
  air_date: str,
  overview: str,
})

export const tvDetailSchema = z.object({
  ...baseItem,
  genre_ids: z.optional(z.array(z.number())),
  name: z.string(),
  first_air_date: str,
  last_air_date: str,
  tagline: str,
  status: str,
  episode_run_time: z._default(z.array(z.number()), []),
  number_of_seasons: num,
  number_of_episodes: num,
  genres: z._default(z.array(genreSchema), []),
  seasons: z._default(z.array(seasonSummarySchema), []),
  created_by: z._default(z.array(z.object({ id: z.number(), name: z.string() })), []),
  networks: z._default(z.array(z.object({ id: z.number(), name: z.string(), logo_path: path })), []),
  ...appended,
  similar: z.optional(tvListSchema),
  recommendations: z.optional(tvListSchema),
  content_ratings: z.optional(z.object({ results: z.array(z.object({ iso_3166_1: z.string(), rating: str })) })),
})

export const episodeSchema = z.object({
  id: z.number(),
  episode_number: z.number(),
  season_number: z.number(),
  name: z.string(),
  overview: str,
  still_path: path,
  runtime: z.nullish(z.number()),
  air_date: str,
  vote_average: num,
})

export const seasonSchema = z.object({
  id: z.number(),
  name: z.string(),
  season_number: z.number(),
  overview: str,
  poster_path: path,
  air_date: str,
  episodes: z._default(z.array(episodeSchema), []),
})

const creditItem = z.pipe(
  z.unknown(),
  z.transform((v) => {
    const r = z
      .discriminatedUnion('media_type', [
        z.extend(movieItemSchema, { media_type: z.literal('movie'), character: str }),
        z.extend(tvItemSchema, { media_type: z.literal('tv'), character: str }),
      ])
      .safeParse(v)
    return r.success ? r.data : null
  }),
)

export const personDetailSchema = z.object({
  id: z.number(),
  name: z.string(),
  biography: str,
  birthday: str,
  deathday: str,
  place_of_birth: str,
  profile_path: path,
  known_for_department: str,
  combined_credits: z.optional(z.object({ cast: z.array(creditItem) })),
})


export type Genre = z.infer<typeof genreSchema>
export type MovieItem = z.infer<typeof movieItemSchema>
export type TvItem = z.infer<typeof tvItemSchema>
export type PersonItem = z.infer<typeof personItemSchema>
export type MultiItem = z.infer<typeof multiItemSchema>
export type Video = z.infer<typeof videoSchema>
export type CastMember = z.infer<typeof castSchema>
export type CrewMember = z.infer<typeof crewSchema>
export type Provider = z.infer<typeof providerSchema>
export type ProviderRegion = z.infer<typeof providerRegionSchema>
export type MovieDetailRaw = z.infer<typeof movieDetailSchema>
export type TvDetailRaw = z.infer<typeof tvDetailSchema>
export type SeasonSummary = z.infer<typeof seasonSummarySchema>
export type Season = z.infer<typeof seasonSchema>
export type Episode = z.infer<typeof episodeSchema>
export type PersonDetailRaw = z.infer<typeof personDetailSchema>
