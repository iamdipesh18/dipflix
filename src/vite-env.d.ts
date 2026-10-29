/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_TMDB_API_KEY?: string
  readonly VITE_TMDB_BASE_URL?: string
  readonly VITE_TMDB_IMAGE_BASE?: string
  readonly VITE_APP_NAME?: string
  readonly VITE_USE_MOCKS?: string
  readonly VITE_ENABLE_HOSTED_VIDEO?: string
  readonly VITE_ENABLE_MULTIEMBED?: string
}
