import { onlineManager } from '@tanstack/react-query'
import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '@/test/mocks/server'
import { renderRoute, seedProfile } from '@/test/utils'
import MovieDetailPage from './MovieDetailPage'
import TvDetailPage from './TvDetailPage'

describe('TV detail', () => {
  it('shows a no-episodes note and fetches no season when the series lists none', async () => {
    seedProfile()
    let seasonRequests = 0
    server.use(
      http.get('*/3/tv/:id/season/:n', () => {
        seasonRequests++
        return HttpResponse.json({ status_message: 'not found' }, { status: 404 })
      }),
      http.get('*/3/tv/:id', ({ params }) =>
        params.id === '424242'
          ? HttpResponse.json({
              id: 424242,
              name: 'Seasonless',
              overview: 'Nothing aired yet.',
              poster_path: null,
              backdrop_path: null,
              seasons: [],
            })
          : undefined,
      ),
    )
    renderRoute(<TvDetailPage />, { path: '/tv/:id', route: '/tv/424242' })

    expect(await screen.findByRole('heading', { name: 'Seasonless' })).toBeInTheDocument()
    expect(screen.getByText('No episode information for this series yet.')).toBeInTheDocument()
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument()
    expect(seasonRequests).toBe(0)
  })
})

describe('Detail pages while offline', () => {
  it('shows an offline state instead of a blank page when the first fetch is paused', async () => {
    seedProfile()
    onlineManager.setOnline(false)
    try {
      renderRoute(<MovieDetailPage />, { path: '/movie/:id', route: '/movie/10378' })
      expect(await screen.findByRole('heading', { name: 'You are offline' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    } finally {
      onlineManager.setOnline(true)
    }
    // Reconnecting resumes the paused fetch.
    expect(
      await screen.findByRole('heading', { name: 'Big Buck Bunny', level: 1 }),
    ).toBeInTheDocument()
  })
})
