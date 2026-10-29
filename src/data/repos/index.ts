import {
  LocalListRepo,
  LocalProfileRepo,
  LocalProgressRepo,
  LocalRatingRepo,
  LocalSearchHistoryRepo,
  LocalSettingsRepo,
} from './local'
import type { ListRepo, ProfileRepo, ProgressRepo, RatingRepo, SearchHistoryRepo, SettingsRepo } from './types'

export interface Repos {
  profiles: ProfileRepo
  list: ListRepo
  progress: ProgressRepo
  ratings: RatingRepo
  searches: SearchHistoryRepo
  settings: SettingsRepo
}

/**
 * The seam for the backend (plan section 13, step B3): this is the one place
 * that decides between local and API repositories.
 */
export const repos: Repos = {
  profiles: new LocalProfileRepo(),
  list: new LocalListRepo(),
  progress: new LocalProgressRepo(),
  ratings: new LocalRatingRepo(),
  searches: new LocalSearchHistoryRepo(),
  settings: new LocalSettingsRepo(),
}

export * from './types'
