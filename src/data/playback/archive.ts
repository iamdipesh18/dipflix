import { z } from '@/lib/zod'
import type { ProviderRegion } from '@/data/tmdb/schemas'
import type { LibraryEntry } from './types'

/**
 * Finds a legally streamable copy of a film on the Internet Archive.
 *
 * Only items whose license field says public domain or Creative Commons are
 * considered, and the match must agree with TMDB on title, year and running
 * time so we never play the wrong film or a clip. Extra safety rules:
 *  - "public domain" is trusted outright only for films old enough that US
 *    copyright has certainly expired (95 years after release); for films up to
 *    1977 it is accepted only when no subscription service streams the film,
 *    since an active rights holder means the upload is mislabeled (e.g. Disney
 *    classics labeled "public domain"). Later films are never public domain;
 *  - "Creative Commons" is rejected when the film is sold or streamed by a
 *    commercial service, because that usually means the upload is mislabeled.
 */

const ARCHIVE = 'https://archive.org'
const PD_YEAR_LIMIT = 1977
/** Films released in or before this year are in the US public domain for certain. */
export const PD_CERTAIN_YEAR = new Date().getFullYear() - 96

const searchSchema = z.object({
  response: z.object({
    docs: z.array(
      z.object({
        identifier: z.string(),
        title: z.pipe(
          z.union([z.string(), z.array(z.string())]),
          z.transform((t) => (Array.isArray(t) ? t[0] ?? '' : t)),
        ),
        year: z.optional(z.union([z.string(), z.number()])),
        downloads: z.optional(z.number()),
        licenseurl: z.pipe(
          z.optional(z.union([z.string(), z.array(z.string())])),
          z.transform((l) => (Array.isArray(l) ? l[0] : l)),
        ),
      }),
    ),
  }),
})

const metadataSchema = z.object({
  metadata: z.optional(
    z.looseObject({
      title: z.optional(z.union([z.string(), z.array(z.string())])),
      licenseurl: z.optional(z.union([z.string(), z.array(z.string())])),
    }),
  ),
  files: z._default(
    z.array(
      z.looseObject({
        name: z.string(),
        format: z.optional(z.string()),
        source: z.optional(z.string()),
        length: z.optional(z.union([z.string(), z.number()])),
      }),
    ),
    [],
  ),
})

export type ArchiveDoc = z.infer<typeof searchSchema>['response']['docs'][number]

export interface MatchTarget {
  tmdbId: number
  title: string
  year: number | null
  runtimeMin: number | null
  providers: ProviderRegion | null
}

/** Lowercase, strip accents, punctuation and a leading article. */
export function normalizeTitle(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/^(the|a|an) /, '')
    .trim()
}

const JUNK = /\b(trailer|teaser|clip|clips|scene|scenes|review|reaction|recap|featurette|behind the scenes|making of|no audio|soundtrack|ost|preview|excerpt|commentary|colorized)\b/i

export function licenseKind(url: string | undefined): 'pd' | 'cc' | null {
  if (!url) return null
  if (/publicdomain/i.test(url)) return 'pd'
  if (/creativecommons\.org\/licenses/i.test(url)) return 'cc'
  return null
}

export function licenseLabel(url: string): string {
  if (/publicdomain\/zero/i.test(url)) return 'CC0 (public domain)'
  if (/publicdomain/i.test(url)) return 'Public domain (US)'
  const m = url.match(/licenses\/([a-z-]+)\/([\d.]+)/i)
  return m ? `CC ${m[1]!.toUpperCase()} ${m[2]}` : 'Creative Commons'
}

function hasCommercialRelease(p: ProviderRegion | null) {
  return Boolean(p?.flatrate?.length || p?.rent?.length || p?.buy?.length)
}

function onSubscriptionService(p: ProviderRegion | null) {
  return Boolean(p?.flatrate?.length)
}

/** Whether a public-domain claim is believable for this film. */
function pdPlausible(t: MatchTarget) {
  if (t.year == null || t.year > PD_YEAR_LIMIT) return false
  return t.year <= PD_CERTAIN_YEAR || !onSubscriptionService(t.providers)
}

/** Whether a film could possibly have a legal free copy; avoids pointless lookups. */
export function isEligible(t: MatchTarget): boolean {
  if (!t.title) return false
  return pdPlausible(t) || !hasCommercialRelease(t.providers)
}

function docYear(d: ArchiveDoc): number | null {
  const y = Number(String(d.year ?? '').slice(0, 4))
  if (y > 1880) return y
  const m = d.title.match(/\b(18[89]\d|19\d\d|20[0-2]\d)\b/)
  return m ? Number(m[1]) : null
}

/** Scores a search hit against the TMDB film; null means "not this film". */
export function scoreDoc(d: ArchiveDoc, t: MatchTarget): number | null {
  const kind = licenseKind(d.licenseurl)
  if (!kind) return null
  if (kind === 'pd' && !pdPlausible(t)) return null
  if (kind === 'cc' && hasCommercialRelease(t.providers)) return null
  if (JUNK.test(d.title)) return null

  const want = normalizeTitle(t.title)
  // Drop years, brackets and common suffixes from the uploaded title before comparing.
  const got = normalizeTitle(d.title.replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/\b(18|19|20)\d\d\b/g, ' '))
  if (!want || !got) return null
  let score = 0
  if (got === want) score += 100
  else if (got.startsWith(want + ' ') || got.endsWith(' ' + want)) score += 60
  else return null

  const y = docYear(d)
  if (t.year != null && y != null) {
    const diff = Math.abs(y - t.year)
    if (diff > 1) return null
    score += diff === 0 ? 30 : 15
  }
  score += Math.min(20, Math.log10((d.downloads ?? 0) + 1) * 4)
  return score
}

interface ArchiveFile {
  name: string
  format?: string
  source?: string
  length?: string | number
}

function lengthSec(f: ArchiveFile): number {
  const v = f.length
  if (typeof v === 'number') return v
  if (!v) return 0
  if (v.includes(':')) return v.split(':').reduce((acc, p) => acc * 60 + Number(p), 0)
  return Number(v) || 0
}

/**
 * Picks streamable files. Archive-made derivatives ("h.264", "512Kb MPEG4")
 * are web-optimized; uploaded originals often are not and never start playing.
 */
export function pickFiles(files: ArchiveFile[], runtimeMin: number | null) {
  const mp4 = files.filter((f) => /\.mp4$/i.test(f.name) && f.source === 'derivative')
  const fits = (f: ArchiveFile) => {
    if (!runtimeMin) return lengthSec(f) >= 60 * 20 || lengthSec(f) === 0
    const sec = lengthSec(f)
    return sec >= runtimeMin * 60 * 0.75 && sec <= runtimeMin * 60 * 1.4
  }
  const hq = mp4.filter((f) => /h\.264/i.test(f.format ?? '') && fits(f))
  const lq = mp4.filter((f) => /512kb/i.test(f.format ?? '') && fits(f))
  const primary = hq[0] ?? lq[0]
  if (!primary) return null
  const fallback = primary === hq[0] ? lq[0] : undefined
  return { primary, fallback, durationSec: Math.round(lengthSec(primary)) }
}

/** archive.org can hang for a long time; a slow answer counts as "not found". */
export const ARCHIVE_TIMEOUT_MS = 8_000

/** The caller's signal combined with a timeout. `timedOut()` tells the two causes apart. */
function withTimeout(signal: AbortSignal | undefined, ms: number) {
  if (typeof AbortSignal.any === 'function' && typeof AbortSignal.timeout === 'function') {
    const timeout = AbortSignal.timeout(ms)
    return {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      timedOut: () => timeout.aborted,
      done: () => {},
    }
  }
  // Older browsers (Safari before 17.4) lack AbortSignal.any.
  const ctrl = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    ctrl.abort(new DOMException('The archive.org request timed out', 'TimeoutError'))
  }, ms)
  const onAbort = () => ctrl.abort(signal?.reason)
  if (signal?.aborted) onAbort()
  else signal?.addEventListener('abort', onAbort, { once: true })
  return {
    signal: ctrl.signal,
    timedOut: () => timedOut,
    done: () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
    },
  }
}

const TIMED_OUT = Symbol('timed out')

/** GETs JSON with a timeout. Resolves to TIMED_OUT on timeout; caller aborts still throw. */
async function getJson(
  url: string,
  signal: AbortSignal | undefined,
  ms: number,
): Promise<{ ok: boolean; status: number; json?: unknown } | typeof TIMED_OUT> {
  const t = withTimeout(signal, ms)
  try {
    const res = await fetch(url, { signal: t.signal })
    if (!res.ok) return { ok: false, status: res.status }
    return { ok: true, status: res.status, json: await res.json() }
  } catch (e) {
    if (t.timedOut() && !signal?.aborted) return TIMED_OUT
    throw e
  } finally {
    t.done()
  }
}

export interface ArchiveLookupOptions {
  timeoutMs?: number
  /** Called when a request timed out, so the caller can avoid caching the miss. */
  onTimeout?: () => void
}

const fileUrl = (id: string, name: string) =>
  `${ARCHIVE}/download/${encodeURIComponent(id)}/${name.split('/').map(encodeURIComponent).join('/')}`

export async function findArchiveCopy(
  t: MatchTarget,
  signal?: AbortSignal,
  { timeoutMs = ARCHIVE_TIMEOUT_MS, onTimeout }: ArchiveLookupOptions = {},
): Promise<LibraryEntry | null> {
  if (!isEligible(t)) return null
  const words = normalizeTitle(t.title)
  if (!words) return null
  const q = `title:("${words}") AND mediatype:(movies) AND (licenseurl:*publicdomain* OR licenseurl:*creativecommons*)`
  const params = new URLSearchParams({ q, rows: '30', output: 'json', 'sort[]': 'downloads desc' })
  for (const f of ['identifier', 'title', 'year', 'downloads', 'licenseurl']) params.append('fl[]', f)

  const res = await getJson(`${ARCHIVE}/advancedsearch.php?${params}`, signal, timeoutMs)
  if (res === TIMED_OUT) {
    onTimeout?.()
    return null
  }
  if (!res.ok) throw new Error(`Archive search failed (${res.status})`)
  const docs = searchSchema.parse(res.json).response.docs

  const ranked = docs
    .map((d) => ({ d, s: scoreDoc(d, t) }))
    .filter((x): x is { d: ArchiveDoc; s: number } => x.s != null)
    .sort((a, b) => b.s - a.s)
    .slice(0, 4)

  for (const { d } of ranked) {
    const meta = await getJson(
      `${ARCHIVE}/metadata/${encodeURIComponent(d.identifier)}`,
      signal,
      timeoutMs,
    )
    if (meta === TIMED_OUT) {
      onTimeout?.()
      continue
    }
    if (!meta.ok) continue
    const parsed = metadataSchema.safeParse(meta.json)
    if (!parsed.success) continue
    const picked = pickFiles(parsed.data.files, t.runtimeMin)
    if (!picked) continue
    const licenseUrl = d.licenseurl!
    return {
      tmdbId: t.tmdbId,
      mediaType: 'movie',
      title: t.title,
      type: 'mp4',
      url: fileUrl(d.identifier, picked.primary.name),
      fallbackUrl: picked.fallback ? fileUrl(d.identifier, picked.fallback.name) : undefined,
      durationSec: picked.durationSec || (t.runtimeMin ?? 0) * 60,
      license: licenseLabel(licenseUrl),
      licenseUrl,
      credit: `“${d.title}” via the Internet Archive (archive.org/details/${d.identifier})`,
      sourceName: 'Internet Archive',
      checkedAt: new Date().toISOString().slice(0, 10),
      subtitles: [],
      auto: true,
    }
  }
  return null
}
