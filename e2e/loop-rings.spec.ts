import { expect, test } from '@playwright/test'

test('a hiring sprint books Jonas, and the way back keeps the rings', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Hiring sprint' }).or(page.getByRole('radio', { name: 'Hiring sprint' })).first().click()
  await page.getByRole('button', { name: 'Let the scheduler start' }).click()
  await expect(page).toHaveURL(/\/loop\/?\?r=/)
  await expect(page.getByText('3 of 4 confirmed.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Approve for Jonas' })).toHaveCount(0)
  await expect(page.getByText('Hiring sprint rings')).toBeVisible()
  await page.getByRole('link', { name: 'Change rings' }).click()
  await expect(page).toHaveURL(/\/\?r=/)
  await expect(page.getByRole('button', { name: 'Let the scheduler start' })).toBeVisible()
})

test('a release week leaves two people to approve, and the plan names both', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Release week' }).or(page.getByRole('radio', { name: 'Release week' })).first().click()
  await page.getByRole('button', { name: 'Let the scheduler start' }).click()
  await expect(page.getByText('1 of 4 confirmed.')).toBeVisible()
  await expect(page.getByText(/Asks Arjun and Jonas again/)).toBeVisible()
  await page.getByRole('button', { name: 'Approve for Arjun' }).click()
  await expect(page.getByText('2 of 4 confirmed.')).toBeVisible()
  await expect(page.getByText(/Asks Jonas again/)).toBeVisible()
})

test('a broken address falls back to the built-in rings', async ({ page }) => {
  await page.goto('/loop?r=nonsense')
  await expect(page.getByText('2 of 4 confirmed.')).toBeVisible()
  await expect(page.getByText('Normal week rings')).toBeVisible()
})
