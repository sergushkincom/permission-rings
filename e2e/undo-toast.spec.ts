import { expect, test, type Locator, type Page } from '@playwright/test'
import { UNDO_ENTER_MS, UNDO_HOLD_MS, UNDO_LIFETIME_MS, UNDO_MORPH_MS } from '../lib/undo-countdown'

function toMs(duration: string) {
  const value = Number.parseFloat(duration)
  return duration.endsWith('ms') ? value : value * 1000
}

async function openUndoToast(page: Page) {
  const face = page.locator('button[data-avatar][aria-label*="In open hours"]:not([aria-label*="set by them"])').first()
  await expect(face).toBeVisible()
  await face.click()
  // The radio is visually hidden; the label is what a person clicks.
  await page.locator('label').filter({ hasText: 'Any time' }).click()
  const toast = page.locator('[data-undo-toast]')
  await expect(toast).toBeVisible()
  return toast
}

async function meterClock(meter: Locator) {
  return meter.evaluate((el) => {
    const animation = el.getAnimations().find((item) => item instanceof CSSAnimation && item.animationName === 'undo-meter')
    const style = getComputedStyle(el)
    return {
      current: animation ? Number(animation.currentTime) : null,
      playState: animation ? animation.playState : style.animationPlayState,
      duration: style.animationDuration,
      delay: style.animationDelay,
      name: style.animationName,
    }
  })
}

test('undo puts the person back and clears the toast', async ({ page }) => {
  await page.goto('/')
  const books = page.locator('dl > div').filter({ hasText: 'Books over focus' }).locator('dd .sr-only')
  await expect(books).toHaveText(/^\d+$/)
  const before = Number(await books.textContent())

  const toast = await openUndoToast(page)
  await expect(books).toHaveText(String(before + 1))
  await toast.getByRole('button', { name: 'Undo' }).click()
  await expect(toast).toBeHidden()
  await expect(books).toHaveText(String(before))
})

test('the bar shrinks across the six second hold', async ({ page }) => {
  await page.goto('/')
  const toast = await openUndoToast(page)
  const meter = toast.locator('.undo-meter')
  const fill = toast.locator('.undo-meter-fill')
  await expect(meter).toBeVisible()
  await expect(toast.locator('.undo-time')).toBeHidden()

  const clock = await meterClock(fill)
  expect(clock.name).toBe('undo-meter')
  expect(toMs(clock.duration)).toBe(UNDO_HOLD_MS)
  expect(toMs(clock.delay)).toBe(UNDO_ENTER_MS)
  expect(clock.playState).toBe('running')

  const start = clock.current ?? 0
  await page.waitForTimeout(400)
  const later = await meterClock(fill)
  expect(later.current ?? 0).toBeGreaterThan(start + 200)
})

test('hovering or focusing pauses the bar and keeps the toast', async ({ page }) => {
  test.setTimeout(45_000)
  await page.goto('/')
  const toast = await openUndoToast(page)
  const fill = toast.locator('.undo-meter-fill')

  await toast.hover()
  await expect.poll(async () => (await meterClock(fill)).playState).toBe('paused')
  const frozen = (await meterClock(fill)).current ?? 0
  await page.waitForTimeout(UNDO_LIFETIME_MS + 400)
  await expect(toast).toBeVisible()
  await expect(toast).not.toHaveClass(/anim-undo-out/)
  const held = (await meterClock(fill)).current ?? 0
  expect(Math.abs(held - frozen)).toBeLessThan(50)

  await toast.getByRole('button', { name: 'Undo' }).focus()
  expect((await meterClock(fill)).playState).toBe('paused')

  await page.mouse.move(0, 0)
  await expect.poll(async () => (await meterClock(fill)).playState).toBe('paused')
  await page.evaluate(() => {
    const active = document.activeElement
    if (active instanceof HTMLElement) active.blur()
  })
  await expect.poll(async () => (await meterClock(fill)).playState).toBe('running')
  await expect(toast).toBeHidden({ timeout: UNDO_LIFETIME_MS + 1000 })
})

async function moveToAnyTime(page: Page, name: string) {
  const face = page.locator(`button[data-avatar][aria-label^="${name},"]`)
  await face.click()
  await page.locator('aside').locator('label').filter({ hasText: 'Any time' }).click()
  return face
}

test('a second move morphs the bar in place and undo puts back only that move', async ({ page }) => {
  await page.goto('/')
  const books = page.locator('dl > div').filter({ hasText: 'Books over focus' }).locator('dd .sr-only')
  await expect(books).toHaveText(/^\d+$/)
  const before = Number(await books.textContent())

  await moveToAnyTime(page, 'Ines Costa')
  const toast = page.locator('[data-undo-toast]')
  await expect(toast).toBeVisible()
  await expect(toast.locator('[data-undo-current]')).toHaveText('Ines Costa moved to Any time.')
  await toast.evaluate((el) => {
    el.setAttribute('data-same', 'yes')
  })

  const fill = toast.locator('.undo-meter-fill')
  await page.waitForTimeout(450)
  const beforeClock = (await meterClock(fill)).current ?? 0
  expect(beforeClock).toBeGreaterThan(200)
  const beforeWidth = await toast.evaluate((el) => el.getBoundingClientRect().width)

  await page.evaluate(() => {
    const bar = document.querySelector('[data-undo-toast]')
    if (!bar) return
    const samples: { current: string; outgoing: string; widthRunning: boolean; opacity: string; leaving: boolean }[] = []
    const read = () => {
      const style = getComputedStyle(bar)
      const widthAnim = bar.getAnimations().find((animation) => animation instanceof CSSTransition && animation.transitionProperty === 'width')
      samples.push({
        current: bar.querySelector('[data-undo-current]')?.textContent ?? '',
        outgoing: bar.querySelector('[data-undo-outgoing]')?.textContent ?? '',
        widthRunning: !!widthAnim && widthAnim.playState === 'running',
        opacity: style.opacity,
        leaving: bar.classList.contains('anim-undo-out'),
      })
    }
    const observer = new MutationObserver(read)
    observer.observe(bar, { attributes: true, childList: true, subtree: true, characterData: true })
    ;(window as unknown as { __undoSamples: typeof samples; __undoStop: () => void }).__undoSamples = samples
    ;(window as unknown as { __undoStop: () => void }).__undoStop = () => observer.disconnect()
  })

  await moveToAnyTime(page, 'Grace Lindqvist')
  const morphed = await page.evaluate(() => {
    const bar = document.querySelector('[data-undo-toast]') as HTMLElement
    const store = window as unknown as {
      __undoSamples: { current: string; outgoing: string; widthRunning: boolean; opacity: string; leaving: boolean }[]
      __undoStop: () => void
    }
    store.__undoStop()
    const hit = store.__undoSamples.find((sample) => sample.outgoing === 'Ines Costa moved to Any time.')
    const style = getComputedStyle(bar)
    return {
      same: bar.getAttribute('data-same') === 'yes',
      current: bar.querySelector('[data-undo-current]')?.textContent ?? '',
      hit: hit ?? null,
      opacity: style.opacity,
      duration: style.transitionDuration,
      property: style.transitionProperty,
      leaving: bar.classList.contains('anim-undo-out'),
    }
  })

  expect(morphed.same).toBe(true)
  expect(morphed.current).toBe('Grace Lindqvist moved to Any time.')
  expect(morphed.hit?.outgoing).toBe('Ines Costa moved to Any time.')
  expect(morphed.hit?.current).toBe('Grace Lindqvist moved to Any time.')
  expect(morphed.hit?.widthRunning).toBe(true)
  expect(morphed.hit?.opacity).toBe('1')
  expect(morphed.hit?.leaving).toBe(false)
  expect(morphed.opacity).toBe('1')
  expect(morphed.leaving).toBe(false)
  expect(morphed.property).toContain('width')
  expect(toMs(morphed.duration)).toBe(UNDO_MORPH_MS)

  const restarted = (await meterClock(toast.locator('.undo-meter-fill'))).current ?? 0
  expect(restarted).toBeLessThan(beforeClock)

  await expect.poll(async () => toast.evaluate((el) => Math.round(el.getBoundingClientRect().width))).toBeGreaterThan(beforeWidth + 8)
  await toast.getByRole('button', { name: 'Undo' }).click()
  await expect(toast).toBeHidden()
  await expect(page.locator('button[data-avatar][aria-label^="Ines Costa,"]')).toHaveAttribute('data-ring', 'any')
  await expect(page.locator('button[data-avatar][aria-label^="Grace Lindqvist,"]')).toHaveAttribute('data-ring', 'hours')
  await expect(books).toHaveText(String(before + 1))
})

test('reduced motion swaps the message in place and restarts the seconds', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await moveToAnyTime(page, 'Ines Costa')
  const toast = page.locator('[data-undo-toast]')
  const time = toast.locator('.undo-time')
  await expect(time).toHaveText('6s')
  await toast.evaluate((el) => {
    el.setAttribute('data-same', 'yes')
  })

  await page.waitForTimeout(UNDO_ENTER_MS + 1100)
  const shown = (await time.textContent())?.trim()
  expect(shown).toMatch(/^[1-5]s$/)

  await moveToAnyTime(page, 'Grace Lindqvist')
  await expect(toast).toHaveAttribute('data-same', 'yes')
  await expect(toast.locator('[data-undo-current]')).toHaveText('Grace Lindqvist moved to Any time.')
  await expect(toast.locator('[data-undo-outgoing]')).toHaveCount(0)
  await expect(time).toHaveText('6s')
  await expect(toast).not.toHaveClass(/anim-undo-out/)
  const motion = await toast.evaluate((el) => {
    const style = getComputedStyle(el)
    const widthAnim = el.getAnimations().find((animation) => animation instanceof CSSTransition && animation.transitionProperty === 'width')
    return { duration: style.transitionDuration, running: !!widthAnim && widthAnim.playState === 'running' }
  })
  expect(toMs(motion.duration.split(',')[0] ?? motion.duration)).toBe(0)
  expect(motion.running).toBe(false)
})

test('reduced motion shows the seconds left and does not animate the bar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const toast = await openUndoToast(page)
  const time = toast.locator('.undo-time')
  const meter = toast.locator('.undo-meter')
  const fill = toast.locator('.undo-meter-fill')

  await expect(time).toBeVisible()
  await expect(time).toHaveText('6s')
  await expect(meter).toBeHidden()
  const clock = await meterClock(fill)
  expect(clock.name).toBe('none')

  await page.waitForTimeout(UNDO_ENTER_MS + 1100)
  const shown = (await time.textContent())?.trim()
  expect(shown).toMatch(/^[1-5]s$/)

  await toast.hover()
  await page.waitForTimeout(1500)
  await expect(time).toHaveText(shown ?? '')
  await expect(toast).toBeVisible()

  await page.mouse.move(0, 0)
  await expect.poll(async () => (await time.textContent())?.trim(), { timeout: 2500 }).not.toBe(shown)
})
