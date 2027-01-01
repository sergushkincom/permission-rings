import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { CENTER, FIELD, OUTSIDE_RADIUS, RING_RADIUS } from './rings'
import {
  MAX_HIT_SLOP,
  MIN_TOUCH_PX,
  OUTSIDE_CAPTURE,
  OUTSIDE_DROP,
  PERSON_DROP,
  RING_HOLD,
  chipAnchor,
  chipNeedsHubSide,
  chipViewportShift,
  faceHitSlop,
  heldRing,
  outsideTarget,
} from './touch-drop'

const anyHours = (RING_RADIUS.any + RING_RADIUS.hours) / 2

describe('face hit area', () => {
  it('grows a small face to the 44px target and leaves a large face alone', () => {
    assert.equal(MIN_TOUCH_PX, 44)
    assert.equal(faceHitSlop(28, 1), (44 - 28) / 2)
    assert.equal(faceHitSlop(64, 1), 0)
    assert.equal(faceHitSlop(44, 1), 0)
    assert.equal(faceHitSlop(10, 0), 0)
  })

  it('caps the slop so neighbours on the inner ring stay grabbable', () => {
    const slop = faceHitSlop(28, 0.5)
    assert.equal(slop, MAX_HIT_SLOP)
    assert.ok(slop < (44 - 14) / 1)
  })
})

describe('sticky rings', () => {
  it('uses the nearest ring when the finger has not settled on one yet', () => {
    assert.equal(heldRing(0, null, PERSON_DROP), 'any')
    assert.equal(heldRing(RING_RADIUS.hours, null, PERSON_DROP), 'hours')
    assert.equal(heldRing(10_000, null, PERSON_DROP), 'ask')
    assert.equal(heldRing(anyHours, null, PERSON_DROP), 'any')
  })

  it('keeps the current ring until the finger passes the midpoint by the hold', () => {
    assert.equal(RING_HOLD, 16)
    assert.equal(heldRing(anyHours - 10, 'hours', PERSON_DROP), 'hours')
    assert.equal(heldRing(anyHours - RING_HOLD, 'hours', PERSON_DROP), 'any')
    assert.equal(heldRing(anyHours + 10, 'any', PERSON_DROP), 'any')
    assert.equal(heldRing(anyHours + RING_HOLD, 'any', PERSON_DROP), 'hours')
  })

  it('ignores a held ring that is not a legal drop for this face', () => {
    assert.equal(heldRing(RING_RADIUS.ask, 'none', PERSON_DROP), 'ask')
  })
})

describe('outside capture', () => {
  it('treats a wide band around the outside orbits as a hit, and refuses the inner rings', () => {
    assert.equal(OUTSIDE_CAPTURE, 40)
    assert.deepEqual(outsideTarget(OUTSIDE_RADIUS.ask, null), { ring: 'ask', valid: true })
    assert.deepEqual(outsideTarget(OUTSIDE_RADIUS.none, null), { ring: 'none', valid: true })
    assert.deepEqual(outsideTarget(OUTSIDE_RADIUS.ask - 30, null), { ring: 'ask', valid: true })
    assert.deepEqual(outsideTarget(RING_RADIUS.hours, null).valid, false)
    assert.equal(outsideTarget(RING_RADIUS.hours, null).ring, 'hours')
  })

  it('holds the outside ring the finger is already on across the narrow gap', () => {
    const split = (OUTSIDE_RADIUS.ask + OUTSIDE_RADIUS.none) / 2
    assert.equal(outsideTarget(split + 4, 'ask').ring, 'ask')
    assert.equal(outsideTarget(OUTSIDE_RADIUS.none, 'ask').ring, 'none')
    assert.equal(OUTSIDE_DROP[0]?.ring, 'ask')
  })
})

describe('preview chip', () => {
  it('keeps the label inside the field and shifts it off the left and right edges', () => {
    assert.equal(chipAnchor(CENTER, 40).align, 'center')
    assert.equal(chipAnchor(20, 40).align, 'start')
    assert.equal(chipAnchor(FIELD - 28, 40).align, 'end')
    assert.equal(chipAnchor(-30, -10).x, 8)
    assert.equal(chipAnchor(-30, -10).y, 8)
    assert.equal(chipAnchor(900, 900).x, FIELD - 8)
  })

  it('sits toward the hub only when the outward chip would leave the viewport', () => {
    assert.equal(chipNeedsHubSide(20, 120, 390), false)
    assert.equal(chipNeedsHubSide(8, 100, 390), false)
    assert.equal(chipNeedsHubSide(7, 100, 390), true)
    assert.equal(chipNeedsHubSide(-40, 60, 390), true)
    assert.equal(chipNeedsHubSide(300, 400, 390), true)
    assert.equal(chipNeedsHubSide(680, 780, 768), true)
    assert.equal(chipNeedsHubSide(100, 200, 1440), false)
  })

  it('shifts a chip the minimum distance to sit inside the viewport', () => {
    const viewport = { width: 390, height: 844 }
    assert.deepEqual(chipViewportShift({ left: -20, top: 40, right: 80, bottom: 64 }, viewport), { x: 28, y: 0 })
    assert.deepEqual(chipViewportShift({ left: 300, top: 40, right: 420, bottom: 64 }, viewport), { x: -38, y: 0 })
    assert.deepEqual(chipViewportShift({ left: 20, top: -10, right: 120, bottom: 14 }, viewport), { x: 0, y: 18 })
    assert.deepEqual(chipViewportShift({ left: 20, top: 800, right: 120, bottom: 860 }, viewport), { x: 0, y: -24 })
    assert.deepEqual(chipViewportShift({ left: 20, top: 40, right: 120, bottom: 64 }, viewport), { x: 0, y: 0 })
  })
})
