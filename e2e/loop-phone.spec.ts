import { expect, test, type Locator, type Page } from '@playwright/test'

async function expectOnScreen(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded()
  const box = await target.boundingBox()
  const width = page.viewportSize()?.width ?? 0
  expect(box).not.toBeNull()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(width)
}

for (const width of [360, 390, 768]) {
  test(`the loop fits a ${width}px screen with its times and actions`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/loop')

    const slots = page.getByRole('region', { name: 'Interviews in the loop' })
    const move = slots.getByRole('button', { name: 'Move' }).first()
    await expectOnScreen(page, move)
    await expectOnScreen(page, slots.getByRole('button', { name: 'Book it myself' }))

    await move.click()
    await expectOnScreen(page, slots.getByRole('button', { name: 'Cancel' }))
    await slots.getByRole('button', { name: 'See replacements' }).click()
    for (const choose of await slots.getByRole('button', { name: /^Choose/ }).all()) {
      await expectOnScreen(page, choose)
    }

    const spill = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(spill).toBe(0)
  })
}
