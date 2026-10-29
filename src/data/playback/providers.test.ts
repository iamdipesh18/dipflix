import { describe, expect, it } from 'vitest'
import { LocalListRepo, LocalProgressRepo } from '@/data/repos/local'
import { parseMediaPath } from './filename'
import { linkSources, mediaFolderEpisodes, mediaFolderSources, titleKey, type MediaIndex, type TitleRef } from './localProviders'

const file = (p: string, subs: string[] = []) => ({ path: p, name: p.split('/').pop()!, size: 2e9, subtitles: subs.map((s) => ({ path: s, lang: 'en' })), meta: parseMediaPath(p) })
const index = (...files: ReturnType<typeof file>[]): MediaIndex => ({ enabled: true, root: 'Videos', files, parsed: files })

const dune2021: TitleRef = { mediaType: 'movie', id: 438631, title: 'Dune', year: 2021 }
const breakingBad: TitleRef = { mediaType: 'tv', id: 1396, title: 'Breaking Bad', year: 2008 }

describe('media folder provider', () => {
  const idx = index(
    file('Movies/Dune (2021)/Dune.2021.2160p.mkv', ['Movies/Dune (2021)/Dune.2021.2160p.en.srt']),
    file('Movies/Dune (1984).mkv'),
    file('Dune.mkv'),
    file('TV/Breaking Bad/Season 1/Breaking.Bad.S01E01.mkv'),
    file('TV/Breaking Bad/Season 1/Breaking.Bad.S01E02.mkv'),
  )

  it('matches the right film by year, ranks year-confirmed files first and flags ambiguous ones', () => {
    const sources = mediaFolderSources(idx, dune2021)
    expect(sources.map((s) => s.entry.credit)).toEqual(['Movies/Dune (2021)/Dune.2021.2160p.mkv', 'Dune.mkv'])
    expect(sources[1]!.label).toContain('no year in filename')
    expect(sources[0]!.subtitles[0]).toMatchObject({ lang: 'en', label: 'English' })
    expect(sources[0]!.url).toBe('/__media/file/Movies/Dune%20(2021)/Dune.2021.2160p.mkv')
    // The 1984 film never matches the 2021 one.
    expect(sources.some((s) => s.entry.credit.includes('1984'))).toBe(false)
  })

  it('resolves exactly the requested episode, never another one or a movie', () => {
    const ep2 = mediaFolderSources(idx, breakingBad, 1, 2)
    expect(ep2).toHaveLength(1)
    expect(ep2[0]!.entry.credit).toContain('S01E02')
    expect(mediaFolderSources(idx, breakingBad, 1, 3)).toEqual([])
    expect(mediaFolderEpisodes(idx, breakingBad)).toEqual([
      { season: 1, episode: 1 },
      { season: 1, episode: 2 },
    ])
  })

  it('returns nothing when the folder is not configured', () => {
    expect(mediaFolderSources({ enabled: false, files: [], parsed: [] }, dune2021)).toEqual([])
  })
})

describe('saved links provider', () => {
  it('turns supported platform pages into embeds and keeps direct files as video', () => {
    const key = titleKey('movie', 45745)
    const links = {
      [key]: [
        { url: 'https://www.youtube.com/watch?v=eRsGyueVLvQ', label: 'yt', addedAt: 2 },
        { url: 'http://nas.local/films/sintel.mp4', label: 'nas', addedAt: 1 },
        { url: 'http://nas.local/hls/sintel/master.m3u8', label: 'hls', addedAt: 0 },
      ],
    }
    const s = linkSources(links, { mediaType: 'movie', id: 45745, title: 'Sintel', year: 2010 })
    expect(s.map((x) => x.kind)).toEqual(['embed', 'mp4', 'hls'])
    expect(s[0]!.url).toContain('youtube-nocookie.com/embed/eRsGyueVLvQ')
    expect(s[0]!.embed?.capabilities.progress).toBe(false)
  })

  it('keys episode links by series, season and episode', () => {
    const links = { [titleKey('tv', 1396, 1, 2)]: [{ url: 'http://nas.local/bb/s01e02.mp4', label: 'x', addedAt: 1 }] }
    expect(linkSources(links, breakingBad, 1, 2)).toHaveLength(1)
    expect(linkSources(links, breakingBad, 1, 3)).toHaveLength(0)
    expect(linkSources(links, { ...breakingBad, mediaType: 'movie' })).toHaveLength(0)
  })
})

describe('profile isolation', () => {
  it('keeps progress and lists separate per profile, and episodes separate per series', async () => {
    const progress = new LocalProgressRepo()
    await progress.save('p_a', { tmdbId: 1396, mediaType: 'tv', season: 1, episode: 2, positionSec: 600, durationSec: 2800, updatedAt: 1 })
    await progress.save('p_b', { tmdbId: 27205, mediaType: 'movie', positionSec: 60, durationSec: 8880, updatedAt: 2 })
    expect((await progress.getAll('p_a')).map((p) => p.tmdbId)).toEqual([1396])
    expect((await progress.getAll('p_b')).map((p) => p.tmdbId)).toEqual([27205])

    // Movie 1396 and series 1396 are different titles.
    await progress.save('p_a', { tmdbId: 1396, mediaType: 'movie', positionSec: 10, durationSec: 100, updatedAt: 3 })
    expect(await progress.getAll('p_a')).toHaveLength(2)

    const list = new LocalListRepo()
    await list.add('p_a', { tmdbId: 1, mediaType: 'movie', addedAt: 1 })
    expect(await list.getAll('p_b')).toEqual([])
  })
})
