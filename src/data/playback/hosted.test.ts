import { describe, expect, it } from 'vitest'
import { hostedEpisodes, hostedSources, hostedUrls, parseHostedConfig } from './hosted'

const MUX = 'EcHgOK9coz5K4rjSwOkoE7Y7O01201YMIC200RI6lNxnhs'
const raw = {
  items: [
    { tmdbId: 10378, mediaType: 'movie', platform: 'mux', playbackId: MUX, rights: 'Mux public demo asset' },
    { tmdbId: 1396, mediaType: 'tv', season: 1, episode: 2, platform: 'cloudflare-stream', customerCode: 'f33zs165nr7gyfy4', videoUid: '6b9e68b07dfee8cc2d116e4c51d6a957', rights: 'Own upload' },
    {
      tmdbId: 1396,
      mediaType: 'tv',
      season: 1,
      episode: 3,
      platform: 'bunny-stream',
      libraryId: 12345,
      videoId: '0b1c2d3e-4f50-6172-8394-a5b6c7d8e9f0',
      cdnHostname: 'vz-abc123.b-cdn.net',
      rights: 'Own upload',
    },
    // invalid entries
    { tmdbId: -4, mediaType: 'movie', platform: 'mux', playbackId: MUX, rights: 'x' },
    { tmdbId: 5, mediaType: 'tv', platform: 'mux', playbackId: MUX, rights: 'x' },
    { tmdbId: 6, mediaType: 'movie', season: 1, episode: 1, platform: 'mux', playbackId: MUX, rights: 'x' },
    { tmdbId: 7, mediaType: 'movie', platform: 'some-aggregator', url: 'https://example.com/{tmdbId}', rights: 'x' },
    { tmdbId: 8, mediaType: 'movie', platform: 'mux', playbackId: 'bad id!', rights: 'x' },
    { tmdbId: 9, mediaType: 'movie', platform: 'mux', playbackId: MUX },
  ],
}

const cfg = parseHostedConfig(raw, true)
const movie = { mediaType: 'movie' as const, id: 10378, title: 'Big Buck Bunny' }
const series = { mediaType: 'tv' as const, id: 1396, title: 'Breaking Bad' }

describe('hosted video config', () => {
  it('keeps valid entries and reports every invalid one with a reason', () => {
    expect(cfg.items).toHaveLength(3)
    expect(cfg.invalid.map((i) => i.index)).toEqual([3, 4, 5, 6, 7, 8])
    expect(cfg.invalid.find((i) => i.index === 4)?.reason).toContain('season and episode')
    expect(cfg.invalid.find((i) => i.index === 5)?.reason).toContain('must not have season')
  })

  it('treats a missing or malformed file as an empty mapping', () => {
    expect(parseHostedConfig(null, true)).toEqual({ enabled: true, items: [], invalid: [] })
    expect(parseHostedConfig({ items: 'nope' }, true).items).toEqual([])
  })

  it('builds only the documented URL formats', () => {
    expect(hostedUrls(cfg.items[0]!)).toEqual({
      hls: `https://stream.mux.com/${MUX}.m3u8`,
      iframe: `https://player.mux.com/${MUX}?autoplay=true`,
    })
    expect(hostedUrls(cfg.items[1]!).hls).toBe('https://customer-f33zs165nr7gyfy4.cloudflarestream.com/6b9e68b07dfee8cc2d116e4c51d6a957/manifest/video.m3u8')
    expect(hostedUrls(cfg.items[2]!)).toEqual({
      hls: 'https://vz-abc123.b-cdn.net/0b1c2d3e-4f50-6172-8394-a5b6c7d8e9f0/playlist.m3u8',
      iframe: 'https://iframe.mediadelivery.net/embed/12345/0b1c2d3e-4f50-6172-8394-a5b6c7d8e9f0?autoplay=true',
    })
  })
})

describe('hosted video sources', () => {
  it('resolves a movie to direct HLS first, then the platform player as fallback', () => {
    const s = hostedSources(cfg, movie)
    expect(s.map((x) => x.kind)).toEqual(['hls', 'embed'])
    expect(s[0]!.providerLabel).toBe('Mux')
    expect(s[1]!.embed?.platform).toBe('Mux')
    expect(s[0]!.label).toContain('Mux public demo asset')
  })

  it('resolves only the exact episode of the right series', () => {
    expect(hostedSources(cfg, series, 1, 2).map((x) => x.providerLabel)).toEqual(['Cloudflare Stream', 'Cloudflare Stream player'])
    expect(hostedSources(cfg, series, 1, 3)[0]!.url).toContain('b-cdn.net')
    expect(hostedSources(cfg, series, 1, 4)).toEqual([])
    expect(hostedSources(cfg, series)).toEqual([]) // no episode given
    expect(hostedEpisodes(cfg, 1396)).toEqual([
      { season: 1, episode: 2 },
      { season: 1, episode: 3 },
    ])
  })

  it('never crosses media types or ids', () => {
    expect(hostedSources(cfg, { ...movie, mediaType: 'tv' }, 1, 1)).toEqual([])
    expect(hostedSources(cfg, { ...series, mediaType: 'movie' })).toEqual([])
    expect(hostedSources(cfg, { ...movie, id: 0 })).toEqual([])
    expect(hostedSources(cfg, { ...movie, id: Number.NaN })).toEqual([])
  })

  it('returns nothing when the provider is switched off', () => {
    const off = parseHostedConfig(raw, false)
    expect(hostedSources(off, movie)).toEqual([])
    expect(hostedEpisodes(off, 1396)).toEqual([])
  })
})
