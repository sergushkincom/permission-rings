import { flushSync } from 'react-dom'

export type ThemeChoice = 'light' | 'dark' | 'system'
export type Appearance = 'light' | 'dark'

/** Same curve as a face settling on a ring. */
const REVEAL_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const REVEAL_MS = 600

let active: ViewTransition | null = null

export function resolveAppearance(choice: ThemeChoice, systemDark: boolean): Appearance {
  if (choice === 'system') return systemDark ? 'dark' : 'light'
  return choice
}

export function currentAppearance(className: string, systemDark: boolean): Appearance {
  const tokens = className.split(/\s+/)
  if (tokens.includes('dark')) return 'dark'
  if (tokens.includes('light')) return 'light'
  return systemDark ? 'dark' : 'light'
}

export function shouldReveal(options: {
  supported: boolean
  reducedMotion: boolean
  from: Appearance
  to: Appearance
}): boolean {
  return options.supported && !options.reducedMotion && options.from !== options.to
}

/** Radius that reaches the farthest corner of the viewport from the switch. */
export function coverRadius(x: number, y: number, width: number, height: number): number {
  return Math.hypot(Math.max(x, width - x), Math.max(y, height - y))
}

function px(value: number) {
  if (!Number.isFinite(value)) return '0px'
  return `${Math.round(value * 10) / 10}px`
}

function paintAppearance(appearance: Appearance) {
  const root = document.documentElement
  root.classList.remove('light', 'dark')
  root.classList.add(appearance)
  root.style.colorScheme = appearance
}

/**
 * Photographs the old page, then the new one, and grows the new page out of the
 * switch. next-themes writes the class in an effect, which is after that
 * photograph, so the class is set here, inside the transition.
 * Without the API, or when motion is reduced, the class changes immediately.
 */
export function revealTheme(options: { next: ThemeChoice; origin: HTMLElement; apply: () => void }) {
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const to = resolveAppearance(options.next, systemDark)
  const from = currentAppearance(document.documentElement.className, systemDark)
  const supported = typeof document.startViewTransition === 'function'

  const commit = () => {
    paintAppearance(to)
    flushSync(options.apply)
  }

  if (!shouldReveal({ supported, reducedMotion, from, to })) {
    commit()
    return
  }

  const rect = options.origin.getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  const radius = coverRadius(x, y, window.innerWidth, window.innerHeight) + 2

  if (active) active.skipTransition()

  const hold = document.createElement('style')
  hold.setAttribute('data-theme-hold', '')
  hold.textContent = '*,*::before,*::after{transition:none!important}'

  const reveal = document.createElement('style')
  reveal.setAttribute('data-theme-reveal', '')
  reveal.textContent = [
    '@keyframes theme-reveal{',
    `from{clip-path:circle(0px at ${px(x)} ${px(y)})}`,
    `to{clip-path:circle(${px(radius)} at ${px(x)} ${px(y)})}`,
    '}',
    ':root::view-transition-new(root){',
    `animation:theme-reveal ${REVEAL_MS}ms ${REVEAL_EASE} both !important`,
    '}',
  ].join('')

  document.head.append(hold, reveal)

  let settled = false
  let transition: ViewTransition | null = null
  const finish = () => {
    if (settled) return
    settled = true
    hold.remove()
    reveal.remove()
    if (active === transition) active = null
  }

  try {
    transition = document.startViewTransition(commit)
  } catch {
    finish()
    commit()
    return
  }

  active = transition
  const timer = window.setTimeout(finish, REVEAL_MS + 600)
  transition.finished.then(
    () => {
      window.clearTimeout(timer)
      finish()
    },
    () => {
      window.clearTimeout(timer)
      finish()
    },
  )
}
