import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import axe from 'axe-core'
import type { ReactElement } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { config } from '@/config'
import { storage } from '@/lib/storage'

export function testQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
}

/** Renders a page inside a memory router and a fresh query client. */
export function renderRoute(element: ReactElement, { path = '/', route = '/' }: { path?: string; route?: string } = {}) {
  const qc = testQueryClient()
  const router = createMemoryRouter([{ path, element }, { path: '*', element: <p>other route</p> }], { initialEntries: [route] })
  const utils = render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { ...utils, router, qc }
}

/** Seeds an active profile so profile-scoped hooks work. */
export function seedProfile(overrides: Partial<{ id: string; name: string; isKids: boolean }> = {}) {
  const profile = {
    id: overrides.id ?? 'p_test',
    name: overrides.name ?? 'Tester',
    avatarColor: config.avatarColors[0],
    isKids: overrides.isKids ?? false,
    createdAt: 1,
    subtitleLang: null,
  }
  storage.write('profiles', { profiles: [profile], activeProfileId: profile.id })
  return profile
}

/** Runs axe and returns serious/critical violations. */
export async function seriousA11yViolations(container: Element) {
  const res = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })
  return res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.help}`)
}
