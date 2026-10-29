import { describe, expect, it } from 'vitest'
import { matchesTitle, parseMediaPath } from './filename'

describe('parseMediaPath', () => {
  it.each([
    ['Inception (2010).mkv', 'Inception', 2010],
    ['Inception.2010.1080p.BluRay.x264-GROUP.mp4', 'Inception', 2010],
    ['Movies/Inception (2010)/movie.mp4', 'Inception', 2010],
    ['The.Grand.Budapest.Hotel.2014.720p.WEB.mp4', 'The Grand Budapest Hotel', 2014],
    ['1917 (2019).mp4', '1917', 2019],
    ['Spirited Away [2001] [1080p].mkv', 'Spirited Away', 2001],
    ['Nosferatu.mp4', 'Nosferatu', null],
  ])('movie %s', (file, title, year) => {
    const p = parseMediaPath(file)
    expect(p.title).toBe(title)
    expect(p.year).toBe(year)
    expect(p.episode).toBeNull()
  })

  it.each([
    ['Breaking.Bad.S01E02.720p.mkv', 'Breaking Bad', 1, 2],
    ['Breaking Bad/Season 1/Breaking Bad - 1x02 - Cats in the Bag.mkv', 'Breaking Bad', 1, 2],
    ['Breaking Bad/Season 2/S02E03.mkv', 'Breaking Bad', 2, 3],
    ['Dark/Season 3/05 - Life and Death.mp4', 'Dark', 3, 5],
  ])('episode %s', (file, title, season, episode) => {
    expect(parseMediaPath(file)).toMatchObject({ title, season, episode })
  })
})

describe('matchesTitle', () => {
  it('matches by normalized title and year', () => {
    const film = { title: 'The Grand Budapest Hotel', year: 2014, mediaType: 'movie' as const }
    expect(matchesTitle(parseMediaPath('Grand.Budapest.Hotel.2014.mp4'), film)).toBe(true)
    expect(matchesTitle(parseMediaPath('The Grand Budapest Hotel (1999).mp4'), film)).toBe(false)
    expect(matchesTitle(parseMediaPath('Budapest.mp4'), film)).toBe(false)
  })

  it('keeps movies and episodes apart and accepts original titles', () => {
    expect(matchesTitle(parseMediaPath('Dark.S01E01.mkv'), { title: 'Dark', year: 2017, mediaType: 'movie' })).toBe(false)
    expect(matchesTitle(parseMediaPath('Dark.S01E01.mkv'), { title: 'Dark', year: 2017, mediaType: 'tv' })).toBe(true)
    expect(matchesTitle(parseMediaPath('Sen to Chihiro (2001).mkv'), { title: 'Spirited Away', originalTitle: 'Sen to Chihiro no Kamikakushi', year: 2001, mediaType: 'movie' })).toBe(false)
    expect(matchesTitle(parseMediaPath('Amelie (2001).mkv'), { title: 'Amélie', year: 2001, mediaType: 'movie' })).toBe(true)
  })
})
