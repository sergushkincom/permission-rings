import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { OUTSIDE_RADIUS, RING_RADIUS } from './rings'
import {
  MAX_HIT_SLOP,
  MIN_TOUCH_PX,
  OUTSIDE_CAPTURE,
  OUTSIDE_DROP,
  PERSON_DROP,
  RING_HOLD,
  chipAnchor,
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
    assert.equal(chipAnchor(284, 40).align, 'center')
    assert.equal(chipAnchor(20, 40).align, 'start')
    assert.equal(chipAnchor(540, 40).align, 'end')
    assert.equal(chipAnchor(-30, -10).x, 8)
    assert.equal(chipAnchor(-30, -10).y, 8)
    assert.equal(chipAnchor(900, 900).x, 568 - 8)
  })
})
