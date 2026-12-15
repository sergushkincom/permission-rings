import { expect, test, type Page } from '@playwright/test'

// The wording test in docs/test-any-time.md. Refs #4.
const DEFAULT = 'Any time'
const COST = 'Uses their focus'

function jonas(page: Page) {
  return page.locator('button[data-avatar][aria-label^="Jonas Becker"]')
}

test('without the param the inner ring keeps its default name', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText(DEFAULT, { exact: true }).first()).toBeVisible()
  await expect(page.getByText(COST)).toHaveCount(0)
  await expect(page.locator(`button[data-avatar][aria-label*="${DEFAULT}"]`).first()).toBeAttached()
})

test('an unknown value keeps the default too', async ({ page }) => {
  await page.goto('/?label=c')
  await expect(page.getByText(DEFAULT, { exact: true }).first()).toBeVisible()
  await expect(page.getByText(COST)).toHaveCount(0)
})

test('?label=b names the inner ring by whose time it spends', async ({ page }) => {
  await page.goto('/?label=b')
  await expect(page.getByText(COST, { exact: true }).first()).toBeVisible()
  await expect(page.getByText(DEFAULT, { exact: true })).toHaveCount(0)
  await expect(page.locator(`button[data-avatar][aria-label*="${DEFAULT}"]`)).toHaveCount(0)

  // The other rings keep their names, so only one word choice changes.
  await expect(page.getByText('In open hours', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Ask first', { exact: true }).first()).toBeVisible()

  // Moving someone uses the same wording, and the switch survives the share param.
  await jonas(page).click()
  await page.locator('label').filter({ hasText: COST }).click()
  await expect(jonas(page)).toHaveAttribute('aria-label', new RegExp(COST))
  await expect(page.getByText('Spends their focus time on your interviews')).toBeVisible()
  await expect.poll(() => new URL(page.url()).searchParams.get('r')).toMatch(/^[A-Za-z0-9_-]{18}$/)
  expect(new URL(page.url()).searchParams.get('label')).toBe('b')
})

test.describe('on a 390 px phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })

  test('the longer ring name stays on screen', async ({ page }) => {
    await page.goto('/?label=b')
    const labels = page.getByText(COST, { exact: true })
    await expect(labels.first()).toBeVisible()
    const width = page.viewportSize()?.width ?? 390
    for (const label of await labels.all()) {
      if (!(await label.isVisible())) continue
      const box = await label.boundingBox()
      expect(box).not.toBeNull()
      expect(box!.x).toBeGreaterThanOrEqual(0)
      expect(box!.x + box!.width).toBeLessThanOrEqual(width)
    }
  })
})
