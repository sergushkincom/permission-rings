import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { coverRadius, currentAppearance, resolveAppearance, shouldReveal } from './theme-reveal'

describe('theme reveal', () => {
  it('resolves system from the platform and leaves an explicit choice alone', () => {
    assert.equal(resolveAppearance('system', true), 'dark')
    assert.equal(resolveAppearance('system', false), 'light')
    assert.equal(resolveAppearance('light', true), 'light')
    assert.equal(resolveAppearance('dark', false), 'dark')
  })

  it('reads the class already on the page, and the platform when the class is missing', () => {
    assert.equal(currentAppearance('__Inter_abc dark bg-background', false), 'dark')
    assert.equal(currentAppearance('__Inter_abc light bg-background', true), 'light')
    assert.equal(currentAppearance('__Inter_abc bg-background', true), 'dark')
    assert.equal(currentAppearance('__Inter_abc bg-background', false), 'light')
  })

  it('grows a circle only when the appearance changes and motion is allowed', () => {
    assert.equal(shouldReveal({ supported: true, reducedMotion: false, from: 'dark', to: 'light' }), true)
    assert.equal(shouldReveal({ supported: true, reducedMotion: true, from: 'dark', to: 'light' }), false)
    assert.equal(shouldReveal({ supported: false, reducedMotion: false, from: 'dark', to: 'light' }), false)
    assert.equal(shouldReveal({ supported: true, reducedMotion: false, from: 'light', to: 'light' }), false)
  })

  it('reaches the far corner of the viewport from the switch', () => {
    const corner = coverRadius(12, 18, 390, 844)
    assert.ok(Math.abs(corner - Math.hypot(390 - 12, 844 - 18)) < 0.001)
    const centre = coverRadius(200, 100, 400, 200)
    assert.ok(Math.abs(centre - Math.hypot(200, 100)) < 0.001)
  })
})
