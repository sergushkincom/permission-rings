import type { RingKey } from './panel-data'
import { FIELD, OUTSIDE_RADIUS, PERSON_RINGS, RING_RADIUS, nearestRing } from './rings'

// Hit size and touch-action follow the Vercel Web Interface Guidelines (MIT),
// not copied code: https://github.com/vercel-labs/web-interface-guidelines
// The 44px floor is WCAG 2.5.5 (AAA).

/**
 * A finger keeps the ring it is already on until it travels this far past the
 * midpoint. Stops the target flickering when the finger rests on a boundary.
 * Field pixels, before the field is scaled to the screen.
 */
export const RING_HOLD = 16

/**
 * Outside orbits are only 14px apart, so a finger can land this far from one
 * and still hit it. Wider than the gap between those two orbits.
 */
export const OUTSIDE_CAPTURE = 40

/** WCAG 2.5.5 (AAA) minimum target, in CSS pixels. */
export const MIN_TOUCH_PX = 44

/**
 * Inner-ring faces sit close together. Cap the extra hit area so a face grows
 * toward 44px without covering its neighbour.
 */
export const MAX_HIT_SLOP = 20

export type DropOption = { ring: RingKey; radius: number }

export const PERSON_DROP: DropOption[] = PERSON_RINGS.map((ring) => ({
  ring,
  radius: RING_RADIUS[ring],
}))

export const OUTSIDE_DROP: DropOption[] = [
  { ring: 'ask', radius: OUTSIDE_RADIUS.ask },
  { ring: 'none', radius: OUTSIDE_RADIUS.none },
]

/** Extra field pixels around a face so the touch target reaches 44 CSS pixels. */
export function faceHitSlop(size: number, scale: number) {
  if (!(scale > 0) || !(size > 0)) return 0
  const screen = size * scale
  if (screen >= MIN_TOUCH_PX) return 0
  const slop = (MIN_TOUCH_PX - screen) / (2 * scale)
  return Math.min(MAX_HIT_SLOP, slop)
}

function closest(distance: number, options: DropOption[]) {
  let best = options[0]
  let bestGap = Number.POSITIVE_INFINITY
  for (const option of options) {
    const gap = Math.abs(option.radius - distance)
    if (gap < bestGap) {
      best = option
      bestGap = gap
    }
  }
  return best
}

/** Nearest ring. The ring already under the finger holds a little past the midpoint. */
export function heldRing(distance: number, held: RingKey | null, options: DropOption[]) {
  const nearest = closest(distance, options)
  if (held === null || held === nearest.ring) return nearest.ring
  const heldOption = options.find((option) => option.ring === held)
  if (!heldOption) return nearest.ring
  const separation = Math.abs(nearest.radius - heldOption.radius)
  const hold = Math.min(RING_HOLD, separation / 2 - 0.5)
  if (hold <= 0) return nearest.ring
  const mid = (heldOption.radius + nearest.radius) / 2
  const outward = nearest.radius > heldOption.radius
  const boundary = outward ? mid + hold : mid - hold
  const stillHeld = outward ? distance < boundary : distance > boundary
  return stillHeld ? held : nearest.ring
}

export function outsideTarget(distance: number, held: RingKey | null): { ring: RingKey; valid: boolean } {
  const legalHeld = held === 'ask' || held === 'none' ? held : null
  const ring = heldRing(distance, legalHeld, OUTSIDE_DROP)
  const chosen = OUTSIDE_DROP.find((option) => option.ring === ring) ?? OUTSIDE_DROP[0]
  const gap = Math.abs(distance - chosen.radius)
  const person = nearestRing(distance, PERSON_RINGS)
  const personGap = Math.abs(distance - RING_RADIUS[person])
  if (gap <= OUTSIDE_CAPTURE || gap <= personGap) return { ring, valid: true }
  return { ring: person, valid: false }
}

export function chipAnchor(x: number, y: number, field = FIELD) {
  const inset = 8
  const align = x < 150 ? 'start' : x > field - 150 ? 'end' : 'center'
  return {
    x: Math.min(field - inset, Math.max(inset, x)),
    y: Math.min(field - inset, Math.max(inset, y)),
    align,
  } as const
}

export type ChipBox = { left: number; top: number; right: number; bottom: number }

/** The outward label would leave the viewport, so it should sit toward the hub. */
export function chipNeedsHubSide(left: number, right: number, viewportWidth: number, margin = 8) {
  return left < margin || right > viewportWidth - margin
}

/** Smallest screen-pixel shift that brings the chip inside the viewport. */
export function chipViewportShift(box: ChipBox, viewport: { width: number; height: number }, margin = 8) {
  let x = 0
  let y = 0
  if (box.left < margin) x = margin - box.left
  else if (box.right > viewport.width - margin) x = viewport.width - margin - box.right
  if (box.top < margin) y = margin - box.top
  else if (box.bottom > viewport.height - margin) y = viewport.height - margin - box.bottom
  return { x, y }
}
