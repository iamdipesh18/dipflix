import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { createProfile } from './helpers'

const ROUTES = ['/', '/movies', '/series', '/search?q=the', '/movie/45745', '/tv/900001', '/collections', '/collections/weekend-picks', '/list', '/settings', '/about', '/nowhere']

for (const theme of ['dark', 'light'] as const) {
  test(`no serious or critical axe issues on any route (${theme})`, async ({ page }) => {
    test.slow()
    await page.emulateMedia({ colorScheme: theme })
    await createProfile(page)
    for (const route of ROUTES) {
      await page.goto(route)
      await page.waitForLoadState('networkidle')
      const results = await new AxeBuilder({ page }).exclude('iframe').analyze()
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
      expect(serious.map((v) => `${route}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`)).toEqual([])
    }
  })
}

test('profile picker is accessible', async ({ page }) => {
  await page.goto('/profiles')
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([])
})
