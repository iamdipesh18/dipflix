import { afterEach, describe, expect, it, vi } from 'vitest'
import { findArchiveCopy, isEligible, licenseKind, licenseLabel, normalizeTitle, pickFiles, scoreDoc, type MatchTarget } from './archive'

const PD = 'http://creativecommons.org/publicdomain/mark/1.0/'
const CC = 'https://creativecommons.org/licenses/by/4.0/'
const target = (over: Partial<MatchTarget> = {}): MatchTarget => ({
  tmdbId: 1,
  title: 'Night of the Living Dead',
  year: 1968,
  runtimeMin: 96,
  providers: null,
  ...over,
})
const doc = (title: string, over: Record<string, unknown> = {}) => ({ identifier: 'x', title, licenseurl: PD, downloads: 1000, ...over })

describe('archive matching', () => {
  it('normalizes titles', () => {
    expect(normalizeTitle('The Cabinet of Dr. Caligari')).toBe('cabinet of dr caligari')
    expect(normalizeTitle('Amélie')).toBe('amelie')
  })

  it('accepts exact titles with the right year and rejects other films', () => {
    expect(scoreDoc(doc('Night of the Living Dead (1968)'), target())).not.toBeNull()
    expect(scoreDoc(doc('Night of the Living Dead', { year: '1990' }), target())).toBeNull()
    expect(scoreDoc(doc('Billy the Kid Returns'), target({ title: 'The Kid', year: 1921 }))).toBeNull()
  })

  it('rejects trailers, clips and reviews', () => {
    expect(scoreDoc(doc('Night of the Living Dead trailer'), target())).toBeNull()
    expect(scoreDoc(doc('Night of the Living Dead - review'), target())).toBeNull()
  })

  it('only trusts "public domain" where it is plausible', () => {
    const disneyPlus = { link: '', flatrate: [{ provider_id: 337, provider_name: 'Disney Plus', logo_path: null, display_priority: 0 }] }
    // Modern films are never public domain.
    expect(scoreDoc(doc('Inception'), target({ title: 'Inception', year: 2010 }))).toBeNull()
    // A 1937 film still streamed by its owner is mislabeled.
    expect(scoreDoc(doc('Snow White and the Seven Dwarfs'), target({ title: 'Snow White and the Seven Dwarfs', year: 1937, providers: disneyPlus }))).toBeNull()
    // The same age without a subscription release is accepted.
    expect(scoreDoc(doc('Detour'), target({ title: 'Detour', year: 1945, runtimeMin: 68 }))).not.toBeNull()
    // Films old enough to be certainly public domain are accepted regardless.
    expect(scoreDoc(doc('Nosferatu'), target({ title: 'Nosferatu', year: 1922, providers: disneyPlus }))).not.toBeNull()
  })

  it('rejects Creative Commons claims for commercially released films', () => {
    const sold = { link: '', buy: [{ provider_id: 1, provider_name: 'Store', logo_path: null, display_priority: 0 }] }
    expect(scoreDoc(doc('Sintel', { licenseurl: CC }), target({ title: 'Sintel', year: 2010 }))).not.toBeNull()
    expect(scoreDoc(doc('Sintel', { licenseurl: CC }), target({ title: 'Sintel', year: 2010, providers: sold }))).toBeNull()
    expect(isEligible(target({ title: 'Inception', year: 2010, providers: sold }))).toBe(false)
    expect(isEligible(target())).toBe(true)
  })

  it('ignores items without an open license', () => {
    expect(licenseKind(undefined)).toBeNull()
    expect(licenseKind('https://example.com/all-rights-reserved')).toBeNull()
    expect(scoreDoc(doc('Night of the Living Dead', { licenseurl: undefined }), target())).toBeNull()
    expect(licenseLabel(CC)).toBe('CC BY 4.0')
    expect(licenseLabel(PD)).toBe('Public domain (US)')
  })

  it('picks web-optimized derivatives with a full-length running time', () => {
    const files = [
      { name: 'orig.mp4', format: 'MPEG4', source: 'original', length: '5760' },
      { name: 'film.mp4', format: 'h.264', source: 'derivative', length: '5750' },
      { name: 'film_512kb.mp4', format: '512Kb MPEG4', source: 'derivative', length: '5750' },
      { name: 'clip.mp4', format: 'h.264', source: 'derivative', length: '120' },
    ]
    const picked = pickFiles(files, 96)
    expect(picked?.primary.name).toBe('film.mp4')
    expect(picked?.fallback?.name).toBe('film_512kb.mp4')
    expect(pickFiles([files[3]!], 96)).toBeNull()
    expect(pickFiles([files[0]!], 96)).toBeNull()
  })
})

describe('archive lookups', () => {
  /** A fetch that never answers, rejecting only when its signal aborts. */
  const hangingFetch = () =>
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          const signal = init?.signal
          signal?.addEventListener('abort', () => reject(signal.reason), { once: true })
        }),
    )

  afterEach(() => vi.restoreAllMocks())

  it('treats a timed-out search as "not found"', async () => {
    hangingFetch()
    const onTimeout = vi.fn()
    await expect(findArchiveCopy(target(), undefined, { timeoutMs: 20, onTimeout })).resolves.toBeNull()
    expect(onTimeout).toHaveBeenCalled()
  })

  it('times out without AbortSignal.any too', async () => {
    hangingFetch()
    const any = AbortSignal.any
    // @ts-expect-error simulating a browser without AbortSignal.any
    AbortSignal.any = undefined
    try {
      await expect(findArchiveCopy(target(), undefined, { timeoutMs: 20 })).resolves.toBeNull()
    } finally {
      AbortSignal.any = any
    }
  })

  it('still rejects when the caller aborts', async () => {
    hangingFetch()
    const ctrl = new AbortController()
    const onTimeout = vi.fn()
    const p = findArchiveCopy(target(), ctrl.signal, { timeoutMs: 5_000, onTimeout })
    ctrl.abort()
    await expect(p).rejects.toBeDefined()
    expect(onTimeout).not.toHaveBeenCalled()
  })
})
