import { expect, test } from '@playwright/test'

test('the week shows booked meetings and a declined hold', async ({ page }) => {
  await page.goto('/loop')
  const week = page.getByRole('region', { name: "Daniel's week" })
  await expect(week).toBeVisible()
  await expect(week.getByLabel(/System design with Arjun Rao/)).toBeVisible()
  await expect(week.getByLabel(/Product sense with Ines Costa/)).toBeVisible()
  await expect(week.locator('[data-cal-kind="declined"]')).toHaveAttribute('data-cal-event', 'coding')
  await expect(week.getByLabel(/Coding, declined/)).toBeVisible()
})

test('approving a meeting flies it onto the week', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/loop')
  await page.getByRole('button', { name: 'Approve for Jonas' }).click()
  await expect(page.getByRole('region', { name: "Daniel's week" }).getByLabel(/Hiring manager with Jonas Becker/)).toBeVisible()
  await expect(page.getByText('3 of 4 confirmed.')).toBeVisible()
})

test('reduced motion still places a newly confirmed meeting on the week', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/loop')
  await page.getByRole('button', { name: 'Approve for Jonas' }).click()
  const meeting = page.getByRole('region', { name: "Daniel's week" }).getByLabel(/Hiring manager with Jonas Becker/)
  await expect(meeting).toBeVisible()
  await expect(meeting).toHaveCSS('opacity', '1')
})

test('booking a replacement replaces the declined hold', async ({ page }) => {
  await page.goto('/loop')
  await page.getByRole('button', { name: 'See replacements' }).click()
  await page.getByRole('button', { name: 'Choose Nadia Haddad for Thu 13 Nov, 11:30' }).click()
  const week = page.getByRole('region', { name: "Daniel's week" })
  await expect(week.locator('[data-cal-kind="declined"]')).toHaveCount(0)
  await expect(week.getByLabel(/Coding with Nadia Haddad/)).toBeVisible()
})
