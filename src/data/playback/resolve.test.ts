import { describe, expect, it } from 'vitest'
import libraryJson from '@/data/content/library.json'
import type { Video } from '@/data/tmdb/schemas'
import { isInLibrary, libraryEpisodes, pickTrailer, resolvePlayback } from './resolve'

const vid = (over: Partial<Video>): Video => ({ id: 'x', key: 'k', name: 'n', site: 'YouTube', type: 'Clip', official: false, published_at: '', ...over })

describe('library.json', () => {
  it('records a license, credit and check date for every title, and has at least 10 films', () => {
    for (const item of libraryJson.items) {
      expect(item.license, item.title).toBeTruthy()
      expect(item.licenseUrl, item.title).toMatch(/^https:\/\//)
      expect(item.credit, item.title).toBeTruthy()
      expect(item.checkedAt, item.title).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
    expect(libraryJson.items.filter((i) => i.mediaType === 'movie').length).toBeGreaterThanOrEqual(10)
  })
})

describe('resolvePlayback', () => {
  it('returns a library stream when we hold the rights', () => {
    const s = resolvePlayback({ mediaType: 'movie', id: 10378 })
    expect(s.kind).toBe('hls')
    expect(isInLibrary('movie', 10378)).toBe(true)
  })

  it('resolves series episodes individually', () => {
    expect(resolvePlayback({ mediaType: 'tv', id: 900001, season: 2, episode: 3 }).kind).toBe('mp4')
    expect(resolvePlayback({ mediaType: 'tv', id: 900001, season: 9, episode: 9 }).kind).toBe('none')
    expect(libraryEpisodes(900001).map((e) => `${e.season}x${e.episode}`)).toEqual(['1x1', '1x2', '2x1', '2x2', '2x3', '2x4'])
  })

  it('falls back to where-to-watch links, then the trailer, then nothing', () => {
    const providers = { link: 'https://x', flatrate: [{ provider_id: 1, provider_name: 'A', logo_path: null, display_priority: 0 }] }
    expect(resolvePlayback({ mediaType: 'movie', id: 1, providers, videos: [vid({ type: 'Trailer' })] }).kind).toBe('external')
    expect(resolvePlayback({ mediaType: 'movie', id: 1, videos: [vid({ type: 'Trailer' })] }).kind).toBe('trailer')
    expect(resolvePlayback({ mediaType: 'movie', id: 1, providers: { link: '' } }).kind).toBe('none')
  })

  it('prefers official trailers on YouTube', () => {
    const best = pickTrailer([
      vid({ id: 'a', type: 'Teaser', official: true }),
      vid({ id: 'b', type: 'Trailer', official: false }),
      vid({ id: 'c', type: 'Trailer', official: true }),
      vid({ id: 'd', type: 'Trailer', official: true, site: 'Vimeo' }),
    ])
    expect(best?.id).toBe('c')
    expect(pickTrailer([])).toBeNull()
  })
})
