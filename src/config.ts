const env = import.meta.env

/** Single source for names, limits and environment-driven settings. */
export const config = {
  appName: env.VITE_APP_NAME || 'Dipflix',
  tmdb: {
    apiKey: env.VITE_TMDB_API_KEY ?? '',
    baseUrl: env.VITE_TMDB_BASE_URL || 'https://api.themoviedb.org/3',
    imageBase: env.VITE_TMDB_IMAGE_BASE || 'https://image.tmdb.org/t/p',
    language: 'en-US',
    region: 'US',
  },
  /** Demo mode: no key configured, or mocks forced on. TMDB calls are answered by MSW fixtures. */
  useMocks: env.VITE_USE_MOCKS === 'true' || !env.VITE_TMDB_API_KEY,
  /** Hosted-video provider (src/data/content/hosted.json). Set VITE_ENABLE_HOSTED_VIDEO=false to turn it off. */
  hostedVideo: env.VITE_ENABLE_HOSTED_VIDEO !== 'false',
  /**
   * MultiEmbed iframe provider (src/data/playback/multiembed.ts): local experiments only.
   * Needs VITE_ENABLE_MULTIEMBED=true and the dev server; production builds never include it.
   */
  multiEmbed: env.DEV && env.VITE_ENABLE_MULTIEMBED === 'true',
  limits: {
    maxProfiles: 5,
    recentSearches: 8,
    searchMinChars: 2,
    searchDebounceMs: 300,
    progressSaveMs: 5000,
    resumeMinSec: 30,
    resumeEndBufferSec: 60,
    nextEpisodePromptSec: 20,
    controlsHideMs: 3000,
    finishedRatio: 0.95,
  },
  staleTime: {
    list: 10 * 60_000,
    detail: 60 * 60_000,
    config: 24 * 60 * 60_000,
  },
  gcTime: 30 * 60_000,
  storagePrefix: 'dipflix:v1:',
  avatarColors: ['#FFB547', '#2DD4BF', '#F472B6', '#818CF8', '#A3E635', '#FB923C', '#38BDF8', '#E879F9'],
} as const
