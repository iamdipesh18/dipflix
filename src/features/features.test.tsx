import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderRoute, seedProfile, seriousA11yViolations } from '@/test/utils'
import { BrowsePage } from './browse/BrowsePage'
import MyListPage from './library/MyListPage'
import { VideoPlayer } from './player/VideoPlayer'
import SearchPage from './search/SearchPage'

describe('Browse filters', () => {
  it('reads filters from the URL and writes changes back', async () => {
    seedProfile()
    renderRoute(<BrowsePage type="movie" />, { path: '/movies', route: '/movies?genre=16' })
    expect(await screen.findByRole('link', { name: /Spirited Away/ })).toBeInTheDocument()
    // Every result is animation.
    expect(screen.queryByRole('link', { name: /^Inception/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    // Unfiltered results include non-animated films again.
    expect(await screen.findByRole('link', { name: /^Inception/ })).toBeInTheDocument()
  })

  it('shows the empty state with a clear action when nothing matches', async () => {
    seedProfile()
    renderRoute(<BrowsePage type="movie" />, { path: '/movies', route: '/movies?genre=37&year=1931' })
    expect(await screen.findByText('No matches')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Clear filters' }).length).toBeGreaterThan(0)
  })
})

describe('Search', () => {
  it('shows recents under 2 characters, then grouped results, and records the search', async () => {
    seedProfile()
    renderRoute(<SearchPage />, { path: '/search', route: '/search' })
    expect(screen.getByText('Your recent searches will show up here.')).toBeInTheDocument()
    const box = screen.getByRole('searchbox', { name: 'Search titles and people' })
    await userEvent.type(box, 'inception{Enter}')
    expect(await screen.findByRole('heading', { name: /Movies/ })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /Inception \(2010\)/ })).toBeInTheDocument()
    await userEvent.clear(box)
    expect(await screen.findByRole('button', { name: 'inception' })).toBeInTheDocument()
  })

  it('shows a no-results state with suggestions', async () => {
    seedProfile()
    renderRoute(<SearchPage />, { path: '/search', route: '/search?q=zzqqxx' })
    expect(await screen.findByRole('heading', { name: 'No results for "zzqqxx"' })).toBeInTheDocument()
    expect(screen.getByText('Popular right now')).toBeInTheDocument()
  })
})

describe('My List', () => {
  it('shows the empty state with a browse action', async () => {
    seedProfile()
    const { container } = renderRoute(<MyListPage />, { path: '/list', route: '/list' })
    expect(await screen.findByText('Your list is empty')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse titles' })).toHaveAttribute('href', '/movies')
    expect(await seriousA11yViolations(container)).toEqual([])
  })
})

describe('VideoPlayer controls', () => {
  const props = {
    src: 'https://example.com/v.mp4',
    kind: 'mp4' as const,
    title: 'Test film',
    subtitles: [{ lang: 'en', label: 'English', url: '/subtitles/x.vtt' }],
    preferredSubtitle: null,
    onSubtitleChange: vi.fn(),
    onProgress: vi.fn(),
    onBack: vi.fn(),
    autoplayNext: true,
  }

  it('has labelled controls and toggles play with the keyboard', async () => {
    renderRoute(<VideoPlayer {...props} />)
    const video = document.querySelector('video')!
    expect(screen.getByRole('slider', { name: 'Seek' })).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: 'Volume' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Play' }).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Full screen' })).toBeInTheDocument()

    const play = vi.spyOn(video, 'play')
    Object.defineProperty(video, 'paused', { configurable: true, get: () => true })
    fireEvent.keyDown(window, { key: 'k' })
    expect(play).toHaveBeenCalled()

    const pause = vi.spyOn(video, 'pause')
    Object.defineProperty(video, 'paused', { configurable: true, get: () => false })
    fireEvent.keyDown(window, { key: ' ' })
    expect(pause).toHaveBeenCalled()
  })

  it('toggles subtitles with C and remembers the choice', () => {
    const onSubtitleChange = vi.fn()
    renderRoute(<VideoPlayer {...props} onSubtitleChange={onSubtitleChange} />)
    fireEvent.keyDown(window, { key: 'c' })
    expect(onSubtitleChange).toHaveBeenCalledWith('en')
  })

  it('asks before resuming and shows shortcuts with ?', async () => {
    renderRoute(<VideoPlayer {...props} resumeAt={125} />)
    expect(screen.getByRole('button', { name: 'Resume from 2:05' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Start over' }))
    expect(screen.queryByText('Continue where you left off?')).not.toBeInTheDocument()
    fireEvent.keyDown(window, { key: '?' })
    expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument()
  })

  it('hands a failed source to the next one instead of showing an error', async () => {
    const onSourceFailed = vi.fn(() => true)
    renderRoute(<VideoPlayer {...props} onSourceFailed={onSourceFailed} />)
    act(() => {
      document.querySelector('video')!.dispatchEvent(new Event('error'))
    })
    expect(onSourceFailed).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('This video could not be played')).not.toBeInTheDocument()
  })

  it('shows the retry screen when the source fails', async () => {
    renderRoute(<VideoPlayer {...props} />)
    const video = document.querySelector('video')!
    act(() => {
      video.dispatchEvent(new Event('error'))
    })
    expect(await screen.findByText('This video could not be played')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Back to title' }))
    expect(props.onBack).toHaveBeenCalled()
  })
})
