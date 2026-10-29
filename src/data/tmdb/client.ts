import type { z } from '@/lib/zod'
import { config } from '@/config'

/** A typed error for anything that goes wrong talking to TMDB. */
export class TmdbError extends Error {
  readonly status: number
  readonly kind: 'http' | 'network' | 'parse' | 'aborted'

  constructor(message: string, status: number, kind: TmdbError['kind']) {
    super(message)
    this.name = 'TmdbError'
    this.status = status
    this.kind = kind
  }

  get isNotFound() {
    return this.status === 404
  }
  get isAuth() {
    return this.status === 401
  }
}

export function isTmdbError(e: unknown): e is TmdbError {
  return e instanceof TmdbError
}

/** Retry twice on network errors, 429 and 5xx; never on 4xx client errors. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) return false
  if (!isTmdbError(error)) return false
  if (error.kind === 'aborted' || error.kind === 'parse') return false
  if (error.kind === 'network') return true
  return error.status === 429 || error.status >= 500
}

type Params = Record<string, string | number | boolean | undefined | null>

export function buildUrl(path: string, params: Params = {}): string {
  const url = new URL(config.tmdb.baseUrl.replace(/\/$/, '') + path)
  url.searchParams.set('api_key', config.tmdb.apiKey || 'demo')
  url.searchParams.set('language', config.tmdb.language)
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
  }
  return url.toString()
}

/**
 * The single TMDB entry point: adds the key and language, validates the
 * response with Zod and throws TmdbError on any failure.
 */
export async function tmdbGet<S extends z.ZodMiniType>(
  path: string,
  params: Params,
  schema: S,
  signal?: AbortSignal,
): Promise<z.infer<S>> {
  let res: Response
  try {
    res = await fetch(buildUrl(path, params), { signal, headers: { accept: 'application/json' } })
  } catch (err) {
    if (signal?.aborted || (err as Error)?.name === 'AbortError') {
      throw new TmdbError('Request cancelled', 0, 'aborted')
    }
    throw new TmdbError('Network error', 0, 'network')
  }

  if (!res.ok) {
    let message = res.statusText || `HTTP ${res.status}`
    try {
      const body = (await res.json()) as { status_message?: string }
      if (body?.status_message) message = body.status_message
    } catch {
      /* body was not JSON */
    }
    throw new TmdbError(message, res.status, 'http')
  }

  let json: unknown
  try {
    json = await res.json()
  } catch {
    throw new TmdbError('Response was not JSON', res.status, 'parse')
  }
  const parsed = schema.safeParse(json)
  if (!parsed.success) {
    console.error(`[tmdb] unexpected response shape for ${path}`, parsed.error.issues.slice(0, 5))
    throw new TmdbError('Unexpected response from TMDB', res.status, 'parse')
  }
  return parsed.data
}
