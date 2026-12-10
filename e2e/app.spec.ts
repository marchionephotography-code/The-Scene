import { expect, test, type Page } from '@playwright/test'

// Keep tests on the built-in sample events: no outside calls.
test.beforeEach(async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort())
  await page.goto('/app/')
  await expect(page.locator('ul.grid > li').first()).toBeVisible()
  // The list fills in over a moment; wait until it's done.
  await expect.poll(() => page.locator('ul.grid > li').count()).toBeGreaterThan(5)
})

const firstCardTitle = (page: Page) => page.locator('ul.grid .card__title').first().innerText()

test('home shows events and the weekend lineup', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Ideas for you' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'This weekend' })).toBeVisible()
})

test('a mood narrows the list', async ({ page }) => {
  const before = await page.locator('ul.grid > li').count()
  await page.getByRole('button', { name: 'Food & drink' }).first().click()
  await expect.poll(() => page.locator('ul.grid > li').count()).toBeLessThan(before)
})

test('an event opens with its own link, and the link opens it again', async ({ page }) => {
  const title = await firstCardTitle(page)
  await page.locator('ul.grid .card__open').first().click()
  await expect(page.locator('.detail__title')).toHaveText(title)
  await expect(page).toHaveURL(/\/e\/[^/]+$/)
  const url = page.url()
  await expect(page.locator('#invite-message')).toHaveValue(new RegExp(url.replace(/[.?*+^$()|[\]\\]/g, '\\$&')))
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/app\/$/)
  await page.goto(url)
  await expect(page.locator('.detail__title')).toHaveText(title)
})

test('setup ranks likes first and hides skips, and Not for me can be undone', async ({ page }) => {
  await page.getByRole('button', { name: 'Set up', exact: true }).click()
  await page.getByRole('button', { name: 'Set up without an account' }).click()
  await page.getByPlaceholder('First name').fill('Sam')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.locator('.interest', { hasText: 'Comedy' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.locator('.interest', { hasText: 'Kid-friendly' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Show me my scene' }).click()
  await expect(page.locator('.toast')).toContainText('Sam')
  await expect(page.locator('.hidden-note')).toContainText('hidden')
  await expect(page.locator('ul.grid li').first()).toContainText('you like comedy')

  const first = await firstCardTitle(page)
  await page.locator('ul.grid .card__open').first().click()
  await page.getByRole('button', { name: 'Not for me' }).click()
  await expect.poll(() => firstCardTitle(page)).not.toBe(first)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(() => firstCardTitle(page)).toBe(first)
})

test('group text goes to everyone picked', async ({ page }) => {
  await page.locator('ul.grid .card__open').first().click()
  await page.getByRole('button', { name: 'Text friends' }).click()
  await expect(page.getByRole('link', { name: /Pick friends in Messages/ })).toHaveAttribute('href', /^sms:/)
  await page.getByRole('button', { name: 'Add a number yourself' }).click()
  for (const [n, ph] of [['Ana', '864 555 0101'], ['Ben', '864-555-0102']]) {
    await page.getByPlaceholder('Name').fill(n)
    await page.getByPlaceholder('Phone number').fill(ph)
    await page.getByRole('button', { name: 'Add friend' }).click()
  }
  await expect(page.locator('.gtext__send')).toHaveText(/Text 2 friends together/)
  await expect(page.locator('.gtext__send')).toHaveAttribute('href', /8645550101.8645550102/)
})

test('outside links open on an in-app page with Back', async ({ page }) => {
  await page.locator('ul.grid .card__open').first().click()
  await page.getByRole('link', { name: 'Directions' }).click()
  await expect(page.locator('dialog.viewer[open]')).toBeVisible()
  await page.locator('dialog.viewer').getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.locator('dialog.viewer')).toHaveCount(0)
  await expect(page.locator('.detail__title')).toBeVisible()
})

test('report a problem', async ({ page }) => {
  await page.locator('ul.grid .card__open').first().click()
  await page.getByRole('button', { name: 'Report a problem' }).click()
  await page.getByRole('radio', { name: 'Wrong price' }).click()
  await page.getByRole('button', { name: 'Send report' }).click()
  await expect(page.getByText('Thanks for the heads-up')).toBeVisible()
})

test('every tab opens', async ({ page }) => {
  for (const [tab, heading] of [['Calendar', 'Your calendar'], ['Saved', 'Saved'], ['You', 'Your scene']] as const) {
    await page.getByRole('button', { name: tab, exact: true }).click()
    await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible()
  }
})

test('appearance switch changes and remembers light or dark', async ({ page }) => {
  await page.getByRole('navigation').getByText('You', { exact: true }).click()
  await page.locator('.seg__opt', { hasText: 'Dark' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-scene-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-scene-theme', 'dark')
  await page.getByRole('navigation').getByText('You', { exact: true }).click()
  await page.locator('.seg__opt', { hasText: 'Light' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-scene-theme', 'light')
})

test('top bar switch flips light and dark', async ({ page }) => {
  const html = page.locator('html')
  const before = await html.getAttribute('data-scene-theme')
  await page.getByRole('button', { name: /Switch to (dark|light) mode/ }).click()
  await expect(html).not.toHaveAttribute('data-scene-theme', before ?? '')
  await page.getByRole('button', { name: /Switch to (dark|light) mode/ }).click()
  await expect(html).toHaveAttribute('data-scene-theme', before ?? 'light')
})

test('pulls several friends from contacts at once', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'contacts', { value: { select: async () => [
      { name: ['Ana Ruiz'], tel: ['(864) 555-0101'] },
      { name: ['Marcus'], tel: ['+1 864 555 0102'] },
      { name: ['No Number'], tel: [] },
    ] } })
  })
  await page.reload()
  await page.locator('ul.grid .card__open').first().click()
  await page.getByRole('button', { name: 'Text friends' }).click()
  await page.getByRole('button', { name: /Choose from contacts/ }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Added 2 friends' })).toContainText('1 had no phone number')
  await expect(page.locator('.gtext__send')).toHaveText(/Text 2 friends together/)
  await expect(page.locator('.gtext__send')).toHaveAttribute('href', /8645550101,\+?1?8645550102/)
})

test('an event opens as its own page and Back returns to the list', async ({ page }) => {
  const card = page.locator('ul.grid .card__open').nth(2)
  await card.scrollIntoViewIfNeeded()
  const y = await page.evaluate(() => window.scrollY)
  await card.click()
  const pg = page.locator('dialog.epage[open]')
  await expect(pg).toBeVisible()
  await expect(pg.getByRole('button', { name: 'Back', exact: true })).toBeFocused()
  await pg.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.locator('dialog.epage')).toHaveCount(0)
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - y)).toBeLessThan(40)
  // The phone's back gesture (browser Back) closes it too.
  await page.locator('ul.grid .card__open').first().click()
  await expect(page.locator('dialog.epage[open]')).toBeVisible()
  await page.goBack()
  await expect(page.locator('dialog.epage')).toHaveCount(0)
  await expect(page).toHaveURL(/\/app\/$/)
})

test('picking a mood scrolls down to the reshuffled list', async ({ page }) => {
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.locator('.mood').filter({ hasText: 'Date night' }).click()
  const headingTop = () => page.locator('#results-heading').evaluate((el) => Math.round(el.getBoundingClientRect().top))
  await expect.poll(headingTop, { timeout: 4000 }).toBeLessThan(250)
  expect(await headingTop()).toBeGreaterThan(0)
  // Clearing the mood doesn't move the page.
  await page.evaluate(() => window.scrollTo(0, 0))
  const tile = page.locator('.mood').filter({ hasText: 'Date night' })
  const y = await page.evaluate(() => window.scrollY)
  await tile.evaluate((el: HTMLElement) => el.click())
  await page.waitForTimeout(800)
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - y)).toBeLessThan(20)
})

test('This weekend keeps the weekend section and scrolls to it', async ({ page }) => {
  const strip = page.locator('.weekend-anchor')
  await expect(strip).toBeVisible()
  await page.locator('button', { hasText: /^This weekend$/ }).first().evaluate((el: HTMLElement) => el.click())
  await expect(strip).toBeVisible()
  const top = () => strip.evaluate((el) => Math.round(el.getBoundingClientRect().top))
  await expect.poll(top, { timeout: 4000 }).toBeLessThan(250)
  expect(await top()).toBeGreaterThan(0)
})
