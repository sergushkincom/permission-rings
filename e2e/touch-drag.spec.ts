import { expect, test, type Locator, type Page } from '@playwright/test'

type TouchSession = Awaited<ReturnType<ReturnType<Page['context']>['newCDPSession']>>

// A 390×844 phone with touch. Refs #3.
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2,
})

function counter(page: Page, label: string): Locator {
  return page.locator('dl > div').filter({ hasText: label }).locator('dd .sr-only')
}

async function readCount(locator: Locator) {
  return Number(await locator.textContent())
}

async function center(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Element has no bounding box')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function movableOpenHoursFace(page: Page) {
  const candidates = page.locator('button[data-avatar][aria-label*="In open hours"]:not([aria-label*="set by them"])')
  await expect(candidates.first()).toBeVisible()
  const label = (await candidates.first().getAttribute('aria-label')) ?? ''
  const name = label.split(',')[0] ?? ''
  const face = page.locator(`button[data-avatar][aria-label^="${name},"]`)
  await face.scrollIntoViewIfNeeded()
  return { face, name }
}

async function touchPoint(client: TouchSession, type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) {
  await client.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y), id: 0 }],
  })
}

test('a finger drag lands a face on another ring', async ({ page }) => {
  await page.goto('/')
  const anyTime = counter(page, 'Books over focus')
  const openHours = counter(page, 'Waits for open time')
  const askFirst = counter(page, 'Asks you first')
  await expect(anyTime).toHaveText(/^\d+$/)

  const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
  expect(overflow).toBeGreaterThan(40)

  const { face } = await movableOpenHoursFace(page)
  await expect(face).toHaveCSS('touch-action', 'none')

  const before = {
    any: await readCount(anyTime),
    hours: await readCount(openHours),
    ask: await readCount(askFirst),
    scroll: await page.evaluate(() => window.scrollY),
  }

  const hub = await center(page.getByAltText('You, hiring manager'))
  const from = await center(face)
  // "In open hours" sits at field radius 184, "Any time" at 120. The ratio stays
  // right after the field is scaled down to the phone.
  const ratio = 120 / 184
  const to = { x: hub.x + (from.x - hub.x) * ratio, y: hub.y + (from.y - hub.y) * ratio }

  const client = await page.context().newCDPSession(page)
  await touchPoint(client, 'touchStart', from.x, from.y)
  const steps = 24
  for (let i = 1; i <= steps; i++) {
    const x = from.x + ((to.x - from.x) * i) / steps
    const y = from.y + ((to.y - from.y) * i) / steps
    await touchPoint(client, 'touchMove', x, y)
  }

  const preview = page.locator('[data-drop-preview]')
  await expect(preview).toBeVisible()
  await expect(preview).toHaveAttribute('data-drop-ring', 'any')
  await expect(preview).toHaveAttribute('data-drop-valid', 'true')

  await touchPoint(client, 'touchEnd')
  await client.detach()

  await expect(face).toHaveAttribute('data-ring', 'any')
  await expect(face).toHaveAttribute('aria-label', /Any time/)
  await expect(anyTime).toHaveText(String(before.any + 1))
  await expect(openHours).toHaveText(String(before.hours - 1))
  await expect(askFirst).toHaveText(String(before.ask))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(before.scroll)
})

test('a second finger drag morphs the undo bar and undo puts back only that drag', async ({ page }) => {
  await page.goto('/')
  const faces = page.locator('button[data-avatar][aria-label*="In open hours"]:not([aria-label*="set by them"])')
  await expect(faces.nth(1)).toBeVisible()
  const firstLabel = (await faces.nth(0).getAttribute('aria-label')) ?? ''
  const secondLabel = (await faces.nth(1).getAttribute('aria-label')) ?? ''
  const firstName = firstLabel.split(',')[0] ?? ''
  const secondName = secondLabel.split(',')[0] ?? ''
  const first = page.locator(`button[data-avatar][aria-label^="${firstName},"]`)
  const second = page.locator(`button[data-avatar][aria-label^="${secondName},"]`)

  const client = await page.context().newCDPSession(page)
  const drag = async (face: Locator) => {
    await face.scrollIntoViewIfNeeded()
    const hub = await center(page.getByAltText('You, hiring manager'))
    const from = await center(face)
    const ratio = 120 / 184
    const to = { x: hub.x + (from.x - hub.x) * ratio, y: hub.y + (from.y - hub.y) * ratio }
    await touchPoint(client, 'touchStart', from.x, from.y)
    const steps = 16
    for (let i = 1; i <= steps; i++) {
      const x = from.x + ((to.x - from.x) * i) / steps
      const y = from.y + ((to.y - from.y) * i) / steps
      await touchPoint(client, 'touchMove', x, y)
    }
    await touchPoint(client, 'touchEnd')
  }

  await drag(first)
  const toast = page.locator('[data-undo-toast]')
  await expect(toast).toBeVisible()
  await expect(toast.locator('[data-undo-current]')).toHaveText(`${firstName} moved to Any time.`)
  await toast.evaluate((el) => {
    el.setAttribute('data-same', 'yes')
  })

  await drag(second)
  await expect(toast).toHaveAttribute('data-same', 'yes')
  await expect(toast.locator('[data-undo-current]')).toHaveText(`${secondName} moved to Any time.`)
  await expect(toast).not.toHaveClass(/anim-undo-out/)
  await toast.getByRole('button', { name: 'Undo' }).click()
  await expect(toast).toBeHidden()
  await expect(first).toHaveAttribute('data-ring', 'any')
  await expect(second).toHaveAttribute('data-ring', 'hours')
  await client.detach()
})

test('a tap shows the tooltip without hover', async ({ page }) => {
  await page.goto('/')
  const { face, name } = await movableOpenHoursFace(page)
  const point = await center(face)
  await page.touchscreen.tap(point.x, point.y)
  const tooltip = page.getByRole('tooltip')
  await expect(tooltip).toBeVisible()
  await expect(tooltip).toContainText(name)
})

test('arrow keys move a focused face inward', async ({ page }) => {
  await page.goto('/')
  const { face, name } = await movableOpenHoursFace(page)
  await face.focus()
  const tooltip = page.getByRole('tooltip')
  await expect(tooltip).toBeVisible()
  await expect(tooltip).toContainText(name)
  await expect(tooltip).toContainText('inward')
  await face.press('ArrowUp')
  await expect(face).toHaveAttribute('data-ring', 'any')
  await expect(face).toHaveAttribute('aria-label', /Any time/)
})
