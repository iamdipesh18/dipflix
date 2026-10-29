import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { storage } from '@/lib/storage'
import { server } from '@/test/mocks/server'
import { renderRoute, seedProfile } from '@/test/utils'
import MyListPage from './MyListPage'

const GONE_ID = 999_999_001

describe('My List', () => {
  it('shows a removable placeholder for a title TMDB no longer has', async () => {
    const profile = seedProfile()
    storage.write(`list:${profile.id}`, [{ tmdbId: GONE_ID, mediaType: 'movie', addedAt: 1 }])
    renderRoute(<MyListPage />, { path: '/list', route: '/list' })

    expect(await screen.findByText('No longer available')).toBeInTheDocument()
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Remove No longer available' }))
    expect(await screen.findByText('Your list is empty')).toBeInTheDocument()
  })

  it('keeps loaded titles next to a not-found one, without a retry note for it', async () => {
    const profile = seedProfile()
    storage.write(`list:${profile.id}`, [
      { tmdbId: GONE_ID, mediaType: 'movie', addedAt: 2 },
      { tmdbId: 10378, mediaType: 'movie', addedAt: 1 },
    ])
    renderRoute(<MyListPage />, { path: '/list', route: '/list' })

    expect(await screen.findByRole('link', { name: /Big Buck Bunny/ })).toBeInTheDocument()
    expect(await screen.findByText('No longer available')).toBeInTheDocument()
    expect(screen.queryByText(/could not be loaded/)).not.toBeInTheDocument()
  })

  it('passes the real error through, so a rejected key says so', async () => {
    const profile = seedProfile()
    storage.write(`list:${profile.id}`, [{ tmdbId: 10378, mediaType: 'movie', addedAt: 1 }])
    server.use(
      http.get('*/3/movie/:id', () =>
        HttpResponse.json({ status_message: 'Invalid API key' }, { status: 401 }),
      ),
    )
    renderRoute(<MyListPage />, { path: '/list', route: '/list' })

    await waitFor(() => expect(screen.getByText(/The TMDB key was rejected/)).toBeInTheDocument())
  })
})
