import { expect, test, type Page } from '@playwright/test'

function booksOverFocus(page: Page) {
  return page.locator('dl > div').filter({ hasText: 'Books over focus' }).locator('dd .sr-only')
}

test('a copied link restores the arrangement and a bad link does not', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')

  const jonas = page.locator('button[data-avatar][aria-label^="Jonas Becker"]')
  const books = booksOverFocus(page)
  await expect(jonas).toHaveAttribute('aria-label', /Ask first/)
  await expect(books).toHaveText(/^\d+$/)
  const before = Number(await books.textContent())
  expect(new URL(page.url()).searchParams.has('r')).toBe(false)

  const entries = () => page.evaluate(() => history.length)
  const historyBefore = await entries()

  await jonas.click()
  await page.locator('label').filter({ hasText: 'Any time' }).click()
  await expect(jonas).toHaveAttribute('aria-label', /Any time/)
  await expect(books).toHaveText(String(before + 1))
  await expect.poll(() => new URL(page.url()).searchParams.get('r')).toMatch(/^[A-Za-z0-9_-]{18}$/)
  expect(await entries()).toBe(historyBefore)

  await page.getByRole('radio', { name: 'Release week' }).click()
  await expect(page.getByRole('radio', { name: 'Release week' })).toBeChecked()
  await expect(jonas).toHaveAttribute('aria-label', /Ask first/)
  expect(await entries()).toBe(historyBefore)

  await page.getByRole('button', { name: 'Copy link' }).click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('Link copied')
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toBe(page.url())

  await page.goto(copied)
  await expect(page.getByRole('radio', { name: 'Release week' })).toBeChecked()
  await expect(page.locator('button[data-avatar][aria-label^="Jonas Becker"]')).toHaveAttribute('aria-label', /Ask first/)
  await page.getByRole('radio', { name: 'Normal week' }).click()
  await expect(page.locator('button[data-avatar][aria-label^="Jonas Becker"]')).toHaveAttribute('aria-label', /Any time/)
  await expect(booksOverFocus(page)).toHaveText(String(before + 1))

  await page.goto('/?r=not-a-real-arrangement')
  await expect(page.locator('button[data-avatar][aria-label^="Jonas Becker"]')).toHaveAttribute('aria-label', /Ask first/)
  await expect(page.getByRole('radio', { name: 'Normal week' })).toBeChecked()
  await expect.poll(() => new URL(page.url()).searchParams.has('r')).toBe(false)
})
