import { expect, test } from '@playwright/test'

test('a saved theme is still there after reload, and reduced motion skips the circle', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('/')

  const root = page.locator('html')
  await expect(root).toHaveClass(/dark/)
  await expect(page.getByRole('radio', { name: 'System theme' })).toBeChecked()

  await page.getByRole('radio', { name: 'Light theme' }).focus()
  await page.keyboard.press('Enter')
  await expect(root).toHaveClass(/light/)
  await expect(root).not.toHaveClass(/\bdark\b/)
  await expect(page.getByRole('radio', { name: 'Light theme' })).toBeChecked()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('theme'))).toBe('light')
  expect(
    await page.evaluate(() =>
      document.getAnimations().some((animation) => animation instanceof CSSAnimation && animation.animationName === 'theme-reveal'),
    ),
  ).toBe(false)

  await page.reload()
  await expect(root).toHaveClass(/light/)
  await expect(root).not.toHaveClass(/\bdark\b/)
  await expect(page.getByRole('radio', { name: 'Light theme' })).toBeChecked()
})

test('the new theme grows from the switch', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveClass(/light/)

  const growing = page.waitForFunction(() =>
    document.getAnimations().some((animation) => animation instanceof CSSAnimation && animation.animationName === 'theme-reveal'),
  )
  await page.getByRole('radio', { name: 'Dark theme' }).click()
  await growing

  await expect(page.locator('html')).toHaveClass(/dark/)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('theme'))).toBe('dark')
  await expect.poll(() => page.locator('style[data-theme-hold]').count()).toBe(0)
  await expect.poll(() => page.locator('style[data-theme-reveal]').count()).toBe(0)

  const face = page.locator('button[data-avatar]').first()
  await expect(face).toBeVisible()
  const transition = await face.evaluate((element) => getComputedStyle(element).transitionProperty)
  expect(transition).not.toBe('none')
})
