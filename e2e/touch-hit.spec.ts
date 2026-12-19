import { expect, test } from '@playwright/test'

// A 390×844 phone. Small faces grow a hit area a finger can catch.
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2,
})

test('a small movable face has a larger touch target than the painted circle', async ({ page }) => {
  await page.goto('/')
  const face = page.locator('button[data-avatar][aria-label^="Hannah Vogel"]')
  await expect(face).toBeVisible()
  await face.scrollIntoViewIfNeeded()
  await expect(face).toHaveCSS('touch-action', 'none')

  const painted = await face.boundingBox()
  if (!painted) throw new Error('Face has no box')
  expect(painted.width).toBeLessThan(44)

  const hit = await face.evaluate((el) => {
    const style = getComputedStyle(el, '::before')
    const slop = Number.parseFloat(getComputedStyle(el).getPropertyValue('--hit-slop')) || 0
    const box = el.getBoundingClientRect()
    const field = el.parentElement?.getBoundingClientRect()
    const scale = field && el.parentElement ? field.width / el.parentElement.offsetWidth : 1
    return {
      slop,
      inset: style.top,
      width: box.width + slop * 2 * scale,
      height: box.height + slop * 2 * scale,
    }
  })

  expect(hit.slop).toBeGreaterThan(0)
  expect(hit.width).toBeGreaterThan(painted.width + 8)
  expect(hit.height).toBeGreaterThan(painted.height + 8)
})
