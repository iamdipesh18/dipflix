import { expect, test } from '@playwright/test'
import { createProfile, navTo, videoTime } from './helpers'

test('1. first visit: profile picker, then Home resolves from skeletons to rows', async ({ page }) => {
  await createProfile(page)
  await expect(page.getByText("Tonight's pick")).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Trending this week' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Free to watch on Dipflix' })).toBeVisible()
  // At least 8 rows of titles.
  await expect.poll(async () => page.locator('section [role=list]').count()).toBeGreaterThanOrEqual(8)
})

test('2. find and save: search, open detail, add to My List, survives reload', async ({ page }) => {
  await createProfile(page)
  await navTo(page, 'Search')
  await page.getByRole('searchbox').fill('Inception')
  await page.getByRole('link', { name: /Inception \(2010\)/ }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Inception' })).toBeVisible()
  await page.getByRole('button', { name: 'My List', exact: true }).click()
  await expect(page.getByRole('button', { name: 'In My List' })).toBeVisible()
  await navTo(page, 'My List')
  await expect(page).toHaveURL(/\/list$/)
  await page.reload()
  await expect(page.getByRole('link', { name: /Inception \(2010\)/ })).toBeVisible()
})

test('3. watch a library film, see it in Continue Watching, resume', async ({ page, browserName }) => {
  test.slow()
  test.skip(browserName === 'firefox', 'Firefox in CI has no H.264 decoder for the test streams')
  await createProfile(page)
  await page.goto('/movie/10378')
  await page.getByRole('link', { name: 'Play', exact: true }).click()
  await expect(page).toHaveURL(/\/watch\/movie\/10378/)
  await expect.poll(() => videoTime(page), { timeout: 45_000 }).toBeGreaterThan(1)
  // Jump ahead (key 1 = 10%) and play long enough for a progress save.
  await page.keyboard.press('1')
  await page.waitForTimeout(6_000)
  // Controls auto-hide after 3 s; any pointer movement brings them back.
  await page.mouse.move(200, 200)
  await page.mouse.move(220, 220)
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.goto('/')
  const row = page.getByRole('region', { name: 'Continue watching' })
  await expect(row).toBeVisible()
  await expect(row.getByRole('progressbar')).toBeVisible()
  await row.getByRole('link', { name: /Big Buck Bunny/ }).click()
  await expect(page.getByRole('button', { name: /Resume from/ })).toBeVisible()
  await page.getByRole('button', { name: /Resume from/ }).click()
  await expect.poll(() => videoTime(page), { timeout: 30_000 }).toBeGreaterThan(40)
})

test('4. series: pick season 2, episode 3, finish it, accept the next episode', async ({ page, browserName }) => {
  test.slow()
  test.skip(browserName === 'firefox', 'Firefox in CI has no H.264 decoder for the test streams')
  await createProfile(page)
  await page.goto('/tv/900001')
  await page.getByRole('combobox', { name: 'Seasons' }).click()
  await page.getByRole('option', { name: /Open Movie Classics/ }).click()
  await page.getByRole('link', { name: /Play episode 3/ }).click()
  await expect(page).toHaveURL(/s=2&e=3/)
  await expect.poll(() => videoTime(page), { timeout: 45_000 }).toBeGreaterThan(0.5)
  await page.evaluate(() => {
    const v = document.querySelector('video')!
    v.currentTime = v.duration - 12
  })
  await page.getByRole('button', { name: 'Play next' }).click()
  await expect(page).toHaveURL(/s=2&e=4/)
})

test('5. online stream: any TMDB title plays from its id', async ({ page }) => {
  // A stub stream page, so the test does not depend on the provider being reachable.
  await page.route('https://multiembed.mov/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<html><body style="background:#000"></body></html>' }),
  )
  await createProfile(page)
  await page.goto('/movie/27205')
  await expect(page.getByRole('heading', { level: 1, name: 'Inception' })).toBeVisible()
  await page.getByRole('link', { name: 'Play', exact: true }).first().click()
  await expect(page).toHaveURL(/\/watch\/movie\/27205/)
  await expect(page.locator('iframe')).toHaveAttribute('src', /multiembed\.mov\/\?video_id=27205&tmdb=1/)
})

test('filters live in the URL and survive a reload', async ({ page }) => {
  await createProfile(page)
  await page.goto('/movies')
  await page.getByRole('combobox', { name: 'Genre' }).click()
  await page.getByRole('option', { name: 'Animation' }).click()
  await expect(page).toHaveURL(/genre=16/)
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Genre' })).toHaveText(/Animation/)
  await page.getByRole('button', { name: 'Clear filters' }).first().click()
  await expect(page).toHaveURL(/\/movies$/)
})

test('unknown routes and collections show the 404 page', async ({ page }) => {
  await createProfile(page)
  await page.goto('/collections/not-a-collection')
  await expect(page.getByText('We could not find that page')).toBeVisible()
  await page.goto('/nowhere')
  await expect(page.getByText('We could not find that page')).toBeVisible()
})
