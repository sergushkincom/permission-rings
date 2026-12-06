import { expect, test, type Locator, type Page } from '@playwright/test'

type TouchSession = Awaited<ReturnType<ReturnType<Page['context']>['newCDPSession']>>

async function center(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Element has no bounding box')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function touchPoint(client: TouchSession, type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) {
  await client.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y), id: 0 }],
  })
}

async function extremeFace(page: Page, side: 'left' | 'right') {
  const faces = page.locator('button[data-avatar]:not([aria-label*="set by them"])')
  await expect(faces.first()).toBeVisible()
  const count = await faces.count()
  let best = 0
  let bestX = side === 'left' ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY
  for (let i = 0; i < count; i++) {
    const point = await center(faces.nth(i))
    if (side === 'left' ? point.x < bestX : point.x > bestX) {
      best = i
      bestX = point.x
    }
  }
  const face = faces.nth(best)
  await face.scrollIntoViewIfNeeded()
  return face
}

function ringRadius(ring: string | null) {
  if (ring === 'any') return 120
  if (ring === 'hours') return 184
  return 244
}

async function dragToAskEdge(page: Page, client: TouchSession, face: Locator) {
  const viewport = page.viewportSize()
  if (!viewport) throw new Error('No viewport')
  const hub = await center(page.getByAltText('You, hiring manager'))
  const from = await center(face)
  const radius = ringRadius(await face.getAttribute('data-ring'))
  const dx = from.x - hub.x
  const dy = from.y - hub.y
  const dist = Math.hypot(dx, dy) || 1
  const ux = dx / dist
  const uy = dy / dist
  const askDist = dist * (244 / radius)

  let lo = 0
  let hi = Math.max(askDist, Math.hypot(viewport.width, viewport.height))
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    const x = hub.x + ux * mid
    const y = hub.y + uy * mid
    const inside = x >= 8 && x <= viewport.width - 8 && y >= 8 && y <= viewport.height - 8
    if (inside) lo = mid
    else hi = mid
  }
  const travel = Math.max(askDist, lo)
  const to = {
    x: Math.min(viewport.width - 8, Math.max(8, hub.x + ux * Math.min(travel, lo))),
    y: Math.min(viewport.height - 8, Math.max(8, hub.y + uy * Math.min(travel, lo))),
  }

  const scroll = await page.evaluate(() => window.scrollY)
  await touchPoint(client, 'touchStart', from.x, from.y)
  const steps = 24
  for (let i = 1; i <= steps; i++) {
    await touchPoint(client, 'touchMove', from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps)
  }
  return { to, scroll }
}

async function expectAskChipOnScreen(page: Page) {
  const viewport = page.viewportSize()
  if (!viewport) throw new Error('No viewport')
  const preview = page.locator('[data-drop-preview]')
  const label = page.locator('[data-drop-label]')
  await expect(preview).toBeVisible()
  await expect(preview).toHaveAttribute('data-drop-ring', 'ask')
  await expect(preview).toHaveAttribute('data-drop-valid', 'true')
  await expect(label).toBeVisible()
  await expect(label).toContainText('Ask first')

  await expect
    .poll(async () => {
      const box = await label.boundingBox()
      if (!box) return 'missing'
      const inside =
        box.x >= -1 &&
        box.y >= -1 &&
        box.x + box.width <= viewport.width + 1 &&
        box.y + box.height <= viewport.height + 1
      return inside ? 'inside' : `outside ${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.width)}x${Math.round(box.height)}`
    })
    .toBe('inside')

  const text = label.locator('span').last()
  const overflow = await text.evaluate((el) => ({
    clipped: el.scrollWidth - el.clientWidth,
    layout: (el.parentElement as HTMLElement).offsetWidth,
  }))
  expect(overflow.clipped).toBeLessThanOrEqual(1)
  expect(overflow.layout).toBeGreaterThan(70)
  const box = await label.boundingBox()
  const textBox = await text.boundingBox()
  if (!box || !textBox) throw new Error('Label has no box')
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
  expect(textBox.x).toBeGreaterThanOrEqual(0)
  expect(textBox.x + textBox.width).toBeLessThanOrEqual(viewport.width)

  expect(await page.evaluate(() => window.scrollX)).toBe(0)
}

async function chipStaysInside(page: Page) {
  await page.goto('/')
  const client = await page.context().newCDPSession(page)
  try {
    for (const side of ['left', 'right'] as const) {
      const face = await extremeFace(page, side)
      const { scroll } = await dragToAskEdge(page, client, face)
      await expectAskChipOnScreen(page)
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scroll)
      const faceBox = await face.boundingBox()
      if (!faceBox) throw new Error('Face has no box')
      const faceCenter = faceBox.x + faceBox.width / 2
      const viewport = page.viewportSize()
      if (!viewport) throw new Error('No viewport')
      if (side === 'left') expect(faceCenter).toBeLessThan(80)
      else expect(faceCenter).toBeGreaterThan(viewport.width - 80)
      await touchPoint(client, 'touchEnd')
      await expect(page.locator('[data-drop-label]')).toHaveCount(0)
    }
  } finally {
    await touchPoint(client, 'touchEnd').catch(() => {})
    await client.detach()
  }
}

test.describe('390 phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  })

  test('the ask-first chip stays fully on screen at the left and right edges', async ({ page }) => {
    await chipStaysInside(page)
  })

  test('reduced motion keeps the ask-first chip on screen', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await chipStaysInside(page)
  })
})

test.describe('768 wide', () => {
  test.use({
    viewport: { width: 768, height: 1024 },
    hasTouch: true,
    isMobile: false,
    deviceScaleFactor: 1,
  })

  test('the ask-first chip stays fully on screen at the left and right edges', async ({ page }) => {
    await chipStaysInside(page)
  })
})
