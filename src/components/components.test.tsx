import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { TitleSummary } from '@/data/tmdb/types'
import { renderRoute, seedProfile, seriousA11yViolations } from '@/test/utils'
import { PosterCard } from './PosterCard'
import { Row } from './Row'
import { EmptyState, ErrorState } from './states'

const item = (id: number, over: Partial<TitleSummary> = {}): TitleSummary => ({
  id,
  mediaType: 'movie',
  title: `Film ${id}`,
  overview: '',
  posterPath: null,
  backdropPath: null,
  date: '2020-01-01',
  year: '2020',
  rating: 7.5,
  voteCount: 10,
  genreIds: [],
  popularity: 1,
  ...over,
})

describe('PosterCard', () => {
  it('links to the detail page with an accessible name and shows a placeholder', () => {
    renderRoute(<PosterCard item={item(27205, { title: 'Inception', year: '2010' })} />)
    const link = screen.getByRole('link', { name: /Inception \(2010\), Movie/ })
    expect(link).toHaveAttribute('href', '/movie/27205')
    expect(screen.getAllByText('Inception').length).toBeGreaterThan(0)
  })

  it('marks titles that are free to watch', () => {
    renderRoute(<PosterCard item={item(10378, { title: 'Big Buck Bunny' })} />)
    expect(screen.getByRole('link', { name: /Free to watch/ })).toBeInTheDocument()
  })

  it('shows progress for continue watching', () => {
    renderRoute(<PosterCard item={item(1)} progress={0.5} />)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50')
  })
})

describe('Row', () => {
  it('renders a labelled list with positions', () => {
    renderRoute(<Row title="Popular" items={[item(1), item(2), item(3)]} />)
    const list = screen.getByRole('list', { name: 'Popular' })
    const items = screen.getAllByRole('listitem')
    expect(list).toBeInTheDocument()
    expect(items[1]).toHaveAttribute('aria-posinset', '2')
    expect(items[1]).toHaveAttribute('aria-setsize', '3')
  })

  it('moves focus between cards with arrow keys', () => {
    renderRoute(<Row title="Popular" items={[item(1), item(2)]} />)
    const links = screen.getAllByRole('link')
    links[0]!.focus()
    fireEvent.keyDown(links[0]!, { key: 'ArrowRight' })
    expect(links[1]).toHaveFocus()
    fireEvent.keyDown(links[1]!, { key: 'Home' })
    expect(links[0]).toHaveFocus()
  })

  it('shows skeletons, errors with retry, and hides when empty', async () => {
    const retry = vi.fn()
    const { unmount } = renderRoute(<Row title="Loading" isLoading />)
    expect(screen.getByRole('list')).toHaveAttribute('aria-busy', 'true')
    unmount()
    const r2 = renderRoute(<Row title="Broken" error={new Error('x')} onRetry={retry} />)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retry).toHaveBeenCalled()
    r2.unmount()
    renderRoute(<Row title="Nothing" items={[]} hideWhenEmpty />)
    expect(screen.queryByText('Nothing')).not.toBeInTheDocument()
  })
})

describe('states', () => {
  it('empty and error states have no serious accessibility issues', async () => {
    seedProfile()
    const { container } = renderRoute(
      <main>
        <EmptyState title="Empty" body="Nothing here" illustration />
        <ErrorState onRetry={() => {}} />
      </main>,
    )
    expect(await seriousA11yViolations(container)).toEqual([])
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
  })
})
