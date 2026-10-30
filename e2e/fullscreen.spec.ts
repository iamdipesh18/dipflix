import { expect, test, type Page } from '@playwright/test'
import { createProfile, isPhone } from './helpers'

const fullscreenElement = (page: Page) => page.evaluate(() => document.fullscreenElement?.tagName ?? null)

test.beforeEach(({ browserName, page }) => {
  // Element full screen is not available on phones (iPhone Safari) and the button hides there.
  test.skip(isPhone(page) || browserName === 'webkit', 'No element full screen in this browser')
})

test('library player: enter and leave full screen with the control button', async ({ page, browserName }) => {
  test.skip(browserName === 'firefox', 'Firefox in CI has no H.264 decoder for the test streams')
  await createProfile(page)
  await page.goto('/watch/movie/10378')
  await page.mouse.move(200, 200)
  await page.getByRole('button', { name: 'Full screen', exact: true }).click()
  await expect.poll(() => fullscreenElement(page)).not.toBeNull()
  await page.mouse.move(220, 220)
  await page.getByRole('button', { name: 'Exit full screen', exact: true }).click()
  await expect.poll(() => fullscreenElement(page)).toBeNull()
})

test('embed player: full screen keeps the exit button reachable', async ({ page }) => {
  // A stub embed page, so the iframe loads without depending on YouTube being reachable.
  await page.route('https://www.youtube-nocookie.com/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<html><body style="background:#000"></body></html>' }),
  )
  await createProfile(page)
  await page.goto('/movie/27205')
  await page.getByText('Add your own source').click()
  await page.getByLabel('Add a stream link').fill('https://www.youtube.com/watch?v=aqz-KE-bpKQ')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByRole('link', { name: /Play from YouTube embed/ }).click()
  await expect(page).toHaveURL(/\/watch\/movie\/27205/)

  await page.getByRole('button', { name: 'Full screen', exact: true }).click()
  await expect.poll(() => fullscreenElement(page)).toBe('DIV')
  // The floating bar fades out while watching and comes back on demand.
  await page.mouse.move(600, 500)
  const reveal = page.getByRole('button', { name: 'Show controls' })
  await expect(reveal).toBeVisible({ timeout: 8_000 })
  await reveal.click()
  const exit = page.getByRole('button', { name: 'Exit full screen', exact: true })
  await expect(exit).toBeVisible()
  await exit.click()
  await expect.poll(() => fullscreenElement(page)).toBeNull()
  // Back still works afterwards.
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL(/\/movie\/27205/)
})
