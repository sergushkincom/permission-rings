import { expect, test, type Page } from '@playwright/test'

async function layout(page: Page) {
  return page.evaluate(() => {
    const footer = document.querySelector('footer')
    const box = footer?.getBoundingClientRect()
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
      footerTop: box ? Math.round(box.top) : null,
      footerBottom: box ? Math.round(box.bottom) : null,
      builtBy: [...document.querySelectorAll('footer a')].find((a) => a.textContent?.includes('Built by'))?.getAttribute('href') ?? null,
    }
  })
}

test.describe('390 phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  })

  test('the loop stays as wide as the screen and the footer stays on screen', async ({ page }) => {
    await page.goto('/loop')
    await expect(page.getByRole('heading', { name: 'Daniel Okafor' })).toBeVisible()

    const closed = await layout(page)
    expect(closed.scrollWidth).toBe(closed.clientWidth)
    expect(closed.innerWidth).toBe(390)
    expect(closed.innerHeight).toBe(844)
    expect(closed.footerTop).toBeGreaterThanOrEqual(0)
    expect(closed.footerBottom).toBeLessThanOrEqual(844)
    expect(closed.builtBy).toBe('https://sergushkin.dev')

    await expect(page.getByRole('link', { name: /Built by Denys Sergushkin/ })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Move' }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Book it myself' })).toBeVisible()

    await page.getByRole('button', { name: 'Move' }).first().click()
    await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible()
    const picker = await layout(page)
    expect(picker.scrollWidth).toBe(picker.clientWidth)
    expect(picker.innerWidth).toBe(390)

    await page.getByRole('button', { name: 'See replacements' }).click()
    await expect(page.getByRole('button', { name: /^Choose / }).first()).toBeVisible()
    const replacements = await layout(page)
    expect(replacements.scrollWidth).toBe(replacements.clientWidth)
    expect(replacements.innerWidth).toBe(390)
    expect(replacements.footerBottom).toBeLessThanOrEqual(844)
  })
})
