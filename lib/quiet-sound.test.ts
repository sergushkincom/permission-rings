import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { SOUND_STORAGE_KEY, soundEnabledFromStored } from './quiet-sound'

describe('quiet sound preference', () => {
  it('stays off until the stored choice is on', () => {
    assert.equal(soundEnabledFromStored(null), false)
    assert.equal(soundEnabledFromStored(''), false)
    assert.equal(soundEnabledFromStored('off'), false)
    assert.equal(soundEnabledFromStored('true'), false)
    assert.equal(soundEnabledFromStored('on'), true)
  })

  it('uses a stable storage key', () => {
    assert.equal(SOUND_STORAGE_KEY, 'sound')
  })
})
