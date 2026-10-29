import { expect, type Page } from '@playwright/test'

/** Flow 1: a first visit lands on the profile picker; create a profile and arrive on Home. */
export async function createProfile(page: Page, name = 'Asha') {
  await page.goto('/')
  await expect(page).toHaveURL(/\/profiles/)
  await page.getByLabel('Name').fill(name)
  await page.getByRole('button', { name: 'Add profile' }).click()
  await expect(page).toHaveURL(/\/$/)
}

export function isPhone(page: Page) {
  return (page.viewportSize()?.width ?? 1000) < 1024
}

/** Navigates with the visible primary navigation (sidebar or bottom tab bar). */
export async function navTo(page: Page, label: string) {
  await page.getByRole('navigation', { name: 'Primary' }).locator('visible=true').getByRole('link', { name: label }).first().click()
}

export async function videoTime(page: Page) {
  return page.evaluate(() => document.querySelector('video')?.currentTime ?? 0)
}
