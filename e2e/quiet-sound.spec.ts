import { expect, test, type Page } from '@playwright/test'
import { TIMING } from '../lib/motion'

type SoundProbe = {
  contexts: number
  starts: number[]
}

async function installSoundProbe(page: Page) {
  await page.addInitScript(() => {
    const probe: SoundProbe = { contexts: 0, starts: [] }
    ;(window as unknown as { __soundProbe: SoundProbe }).__soundProbe = probe
    const Original = window.AudioContext
    window.AudioContext = class extends Original {
      constructor() {
        super()
        probe.contexts += 1
      }
      createOscillator() {
        const osc = super.createOscillator()
        const start = osc.start.bind(osc)
        osc.start = ((when?: number) => {
          probe.starts.push(osc.frequency.value)
          return start(when)
        }) as typeof osc.start
        return osc
      }
    }
  })
}

async function readProbe(page: Page) {
  return page.evaluate(() => (window as unknown as { __soundProbe: SoundProbe }).__soundProbe)
}

async function center(locator: ReturnType<Page['locator']>) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Element has no bounding box')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function dropOpenHoursFaceOnAnyTime(page: Page, index = 0) {
  const candidates = page.locator('button[data-avatar][aria-label*="In open hours"]:not([aria-label*="set by them"])')
  await expect(candidates.nth(index)).toBeVisible()
  const label = (await candidates.nth(index).getAttribute('aria-label')) ?? ''
  const name = label.split(',')[0]
  const face = page.locator(`button[data-avatar][aria-label^="${name},"]`)
  const hub = await center(page.getByAltText('You, hiring manager'))
  const from = await center(face)
  const ratio = 120 / 184
  const to = { x: hub.x + (from.x - hub.x) * ratio, y: hub.y + (from.y - hub.y) * ratio }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 30 })
  await page.mouse.up()
  await expect(face).toHaveAttribute('aria-label', /Any time/)
}

test('sound stays off until the speaker is turned on, then a drop and undo play different notes', async ({ page }) => {
  await installSoundProbe(page)
  await page.goto('/')

  const toggle = page.getByRole('button', { name: 'Sound off' })
  await expect(toggle).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  expect(await page.evaluate(() => localStorage.getItem('sound'))).toBeNull()

  await dropOpenHoursFaceOnAnyTime(page)
  await expect(page.locator('[data-undo-toast]')).toBeVisible()
  expect(await readProbe(page)).toEqual({ contexts: 0, starts: [] })

  await toggle.click()
  const on = page.getByRole('button', { name: 'Sound on' })
  await expect(on).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('sound'))).toBe('on')
  await expect.poll(async () => (await readProbe(page)).starts.length).toBeGreaterThan(0)
  const afterToggle = await readProbe(page)
  expect(afterToggle.contexts).toBe(1)
  expect(afterToggle.starts).toEqual([880])

  await page.locator('[data-undo-toast]').getByRole('button', { name: 'Undo' }).click()
  await expect.poll(async () => (await readProbe(page)).starts).toEqual([880, 392, 262])
  await expect(page.locator('[data-undo-toast]')).toBeHidden()
  await page.waitForTimeout(TIMING.travel + 50)

  await dropOpenHoursFaceOnAnyTime(page, 1)
  await expect.poll(async () => (await readProbe(page)).starts).toEqual([880, 392, 262, 880])
})

test('a saved sound choice is still on after reload, and nothing plays on load', async ({ page }) => {
  await installSoundProbe(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Sound off' }).click()
  await expect(page.getByRole('button', { name: 'Sound on' })).toHaveAttribute('aria-pressed', 'true')

  await page.reload()
  await expect(page.getByRole('button', { name: 'Sound on' })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('sound'))).toBe('on')
  expect(await readProbe(page)).toEqual({ contexts: 0, starts: [] })
})
