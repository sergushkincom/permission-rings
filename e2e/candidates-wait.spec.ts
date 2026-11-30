import { expect, test, type Locator, type Page } from '@playwright/test'
import type { ContextKey } from '../lib/panel-data'
import { candidateStates, waitShare } from '../lib/candidates'
import { initialPolicies } from '../lib/rings'

function stat(panel: Locator, label: string) {
  return panel.locator('dl > div').filter({ hasText: label })
}

async function openCandidates(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /^Candidates,/ }).click()
  const panel = page.getByRole('complementary', { name: 'Candidates in flight' })
  await expect(panel.getByRole('heading', { name: 'Candidates in flight' })).toBeVisible()
  return panel
}

function expectedShares(context: ContextKey) {
  const waiting = candidateStates(initialPolicies(), context).filter((row) => row.state === 'waiting')
  const longest = Math.max(...waiting.map((row) => row.waitDays))
  return waiting.map((row) => ({ name: row.name, share: waitShare(row.waitDays, longest) }))
}

async function scaleX(bar: Locator) {
  const value = await bar.evaluate((el) => getComputedStyle(el).transform)
  if (value === 'none') return 1
  const match = /^matrix\(([-0-9.e]+)/.exec(value)
  if (!match) throw new Error(`unexpected transform ${value}`)
  return Number(match[1])
}

test('waiting totals roll and each wait is a bar against the longest', async ({ page }) => {
  const panel = await openCandidates(page)

  await expect(stat(panel, 'Waiting now').locator('.sr-only')).toHaveText('4')
  await expect(stat(panel, 'Waiting now').locator('[data-roll]')).toHaveAttribute('style', /translateY\(-40%\)/)
  await expect(stat(panel, 'Longest wait').locator('.sr-only')).toHaveText('9')
  await expect(stat(panel, 'Longest wait').locator('[data-roll]')).toHaveAttribute('style', /translateY\(-90%\)/)
  await expect(stat(panel, 'Longest wait')).toContainText('days')

  for (const row of expectedShares('normal')) {
    const bar = panel.getByRole('listitem', { name: new RegExp(row.name) }).locator('[data-wait-bar]')
    await expect(bar).toHaveCount(1)
    expect(Math.abs((await scaleX(bar)) - row.share)).toBeLessThan(0.02)
  }
  await expect(panel.getByRole('listitem', { name: /Elif Demir/ }).locator('[data-wait-bar]')).toHaveCount(0)
  await expect(panel.locator('[data-wait-bar]').first()).toHaveCSS('transition-duration', '0.4s')

  await page.getByRole('radio', { name: 'Hiring sprint' }).click()

  await expect(stat(panel, 'Waiting now').locator('.sr-only')).toHaveText('1')
  await expect(stat(panel, 'Waiting now').locator('[data-roll]')).toHaveAttribute('style', /translateY\(-10%\)/)
  await expect(stat(panel, 'Longest wait').locator('.sr-only')).toHaveText('9')
  await expect(panel.locator('[data-wait-bar]')).toHaveCount(1)
  expect(Math.abs((await scaleX(panel.locator('[data-wait-bar]'))) - 1)).toBeLessThan(0.02)
  await expect(panel.getByText('Nobody is waiting.')).toHaveCount(0)
})

test('reduced motion leaves the wait numbers and bars still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const panel = await openCandidates(page)
  const roll = stat(panel, 'Waiting now').locator('[data-roll]')
  const bar = panel.locator('[data-wait-bar]').first()
  await expect(roll).toHaveCSS('transition-property', 'none')
  await expect(bar).toHaveCSS('transition-property', 'none')

  await page.getByRole('radio', { name: 'Hiring sprint' }).click()
  await expect(stat(panel, 'Waiting now').locator('.sr-only')).toHaveText('1')
  await expect(stat(panel, 'Waiting now').locator('[data-roll]')).toHaveAttribute('style', /translateY\(-10%\)/)
  await expect(bar).toHaveCSS('transition-property', 'none')
})
