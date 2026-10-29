import { describe, expect, it } from 'vitest'
import { compareEpisodes } from './hooks'

describe('episode order', () => {
  it('sorts by season and episode with specials (season 0) last', () => {
    const list = [
      { season: 2, episode: 1 },
      { season: 0, episode: 2 },
      { season: 1, episode: 2 },
      { season: 0, episode: 1 },
      { season: 1, episode: 1 },
    ].sort(compareEpisodes)
    expect(list.map((e) => `${e.season}x${e.episode}`)).toEqual(['1x1', '1x2', '2x1', '0x1', '0x2'])
  })
})
