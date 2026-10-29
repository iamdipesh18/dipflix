import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { z } from '@/lib/zod'
import { server } from '@/test/mocks/server'
import { buildUrl, shouldRetry, tmdbGet, TmdbError } from './client'
import { discover, getMovieDetail, getTvDetail, searchMulti } from './endpoints'
import { keys } from './keys'

describe('tmdb client', () => {
  it('adds key, language and drops empty params', () => {
    const url = new URL(buildUrl('/movie/popular', { page: 2, empty: '', nope: undefined }))
    expect(url.pathname).toBe('/3/movie/popular')
    expect(url.searchParams.get('page')).toBe('2')
    expect(url.searchParams.get('language')).toBe('en-US')
    expect(url.searchParams.has('api_key')).toBe(true)
    expect(url.searchParams.has('empty')).toBe(false)
    expect(url.searchParams.has('nope')).toBe(false)
  })

  it('throws a typed 404 error', async () => {
    const err = await getMovieDetail(999999).catch((e) => e)
    expect(err).toBeInstanceOf(TmdbError)
    expect(err.status).toBe(404)
    expect(err.isNotFound).toBe(true)
  })

  it('throws a parse error on unexpected shapes', async () => {
    server.use(http.get('*/3/odd', () => HttpResponse.json({ nope: true })))
    const err = await tmdbGet('/odd', {}, z.object({ page: z.number() })).catch((e) => e)
    expect(err).toBeInstanceOf(TmdbError)
    expect(err.kind).toBe('parse')
  })

  it('maps network failures', async () => {
    server.use(http.get('*/3/down', () => HttpResponse.error()))
    const err = await tmdbGet('/down', {}, z.any()).catch((e) => e)
    expect(err.kind).toBe('network')
  })

  it('retries only network errors, 429 and 5xx, at most twice', () => {
    expect(shouldRetry(0, new TmdbError('x', 0, 'network'))).toBe(true)
    expect(shouldRetry(0, new TmdbError('x', 503, 'http'))).toBe(true)
    expect(shouldRetry(0, new TmdbError('x', 429, 'http'))).toBe(true)
    expect(shouldRetry(0, new TmdbError('x', 404, 'http'))).toBe(false)
    expect(shouldRetry(0, new TmdbError('x', 401, 'http'))).toBe(false)
    expect(shouldRetry(2, new TmdbError('x', 503, 'http'))).toBe(false)
    expect(shouldRetry(0, new Error('other'))).toBe(false)
  })

  it('normalizes movie detail with appended data', async () => {
    const d = await getMovieDetail(27205)
    expect(d.title).toBe('Inception')
    expect(d.mediaType).toBe('movie')
    expect(d.year).toBe('2010')
    expect(d.cast.length).toBeGreaterThan(0)
    expect(d.genres.map((g) => g.name)).toContain('Action')
  })

  it('serves Dipflix Originals locally', async () => {
    const d = await getTvDetail(900001)
    expect(d.isOriginal).toBe(true)
    expect(d.tv?.seasons).toHaveLength(2)
  })

  it('applies discover filters', async () => {
    const res = await discover('movie', { genre: 16 })
    expect(res.results.length).toBeGreaterThan(0)
    expect(res.results.every((t) => t.genreIds.includes(16))).toBe(true)
  })

  it('groups search results', async () => {
    const res = await searchMulti('inception')
    expect(res.movies[0]?.title).toBe('Inception')
    const people = await searchMulti('leonardo')
    expect(people.people[0]?.name).toBe('Leonardo DiCaprio')
  })
})

describe('query keys', () => {
  it('never collide across types and normalize search terms', () => {
    expect(keys.detail('movie', 1)).not.toEqual(keys.detail('tv', 1))
    expect(keys.movie.detail(5)).toEqual(keys.detail('movie', 5))
    expect(keys.search('  Dune ')).toEqual(keys.search('dune'))
    expect(keys.search('dune', true)).not.toEqual(keys.search('dune'))
  })
})
