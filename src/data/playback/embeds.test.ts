import { describe, expect, it } from 'vitest'
import { classifyLink, resolveEmbed, validateLink } from './embeds'

describe('embed adapters', () => {
  it('turns YouTube page and share URLs into privacy-enhanced embeds', () => {
    for (const url of ['https://www.youtube.com/watch?v=eRsGyueVLvQ', 'https://youtu.be/eRsGyueVLvQ', 'https://www.youtube.com/embed/eRsGyueVLvQ']) {
      expect(resolveEmbed(url)?.embedUrl).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/eRsGyueVLvQ\?/)
    }
    expect(resolveEmbed('https://youtu.be/eRsGyueVLvQ?t=90')?.embedUrl).toContain('start=90')
  })

  it('supports Vimeo including unlisted hashes', () => {
    expect(resolveEmbed('https://vimeo.com/76979871')?.embedUrl).toBe('https://player.vimeo.com/video/76979871?autoplay=1')
    expect(resolveEmbed('https://vimeo.com/76979871/abc123')?.embedUrl).toContain('h=abc123')
  })

  it('supports Internet Archive items and specific files', () => {
    expect(resolveEmbed('https://archive.org/details/Sintel')?.embedUrl).toBe('https://archive.org/embed/Sintel')
    expect(resolveEmbed('https://archive.org/details/Sintel/sintel-2048-stereo_512kb.mp4')?.embedUrl).toBe(
      'https://archive.org/embed/Sintel/sintel-2048-stereo_512kb.mp4',
    )
  })

  it('rejects anything that is not a supported platform', () => {
    expect(resolveEmbed('https://example.com/embed/movie?tmdb=27205')).toBeNull()
    expect(resolveEmbed('http://www.youtube.com/watch?v=eRsGyueVLvQ')).toBeNull() // https only
    expect(resolveEmbed('https://www.youtube.com/watch?v=short')).toBeNull()
    expect(resolveEmbed('not a url')).toBeNull()
  })

  it('classifies saved links', () => {
    expect(classifyLink('https://youtu.be/eRsGyueVLvQ')).toBe('embed')
    expect(classifyLink('https://cdn.example.com/master.m3u8?token=1')).toBe('hls')
    expect(classifyLink('http://192.168.1.10:8096/film.mp4')).toBe('mp4')
  })

  it('validates links and refuses embedded credentials', () => {
    expect(validateLink(' https://cdn.example.com/a.mp4 ')).toEqual({ ok: true, url: 'https://cdn.example.com/a.mp4' })
    expect(validateLink('ftp://x/a.mp4')).toMatchObject({ ok: false, reason: 'protocol' })
    expect(validateLink('https://user:secret@nas.local/a.mp4')).toMatchObject({ ok: false, reason: 'credentials' })
    expect(validateLink('nope')).toMatchObject({ ok: false, reason: 'malformed' })
  })
})
