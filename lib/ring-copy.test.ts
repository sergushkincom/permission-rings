import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { labelVariant, ringCopy } from './ring-copy'
import { RING_HINT, RING_LABEL } from './rings'

describe('ring copy variant', () => {
  it('keeps the default wording without the param or with any other value', () => {
    for (const raw of [undefined, null, '', 'a', 'B2', 'c', ['a', 'b']]) {
      assert.equal(labelVariant(raw), 'a', `${JSON.stringify(raw)} should stay on the default`)
    }
    const copy = ringCopy('a')
    assert.equal(copy.label.any, 'Any time')
    assert.deepEqual(copy.label, RING_LABEL)
    assert.deepEqual(copy.hint, RING_HINT)
  })

  it('switches to the cost wording for b, in any case', () => {
    for (const raw of ['b', 'B', ' b ', ['b', 'a']]) assert.equal(labelVariant(raw), 'b')
    const copy = ringCopy('b')
    assert.equal(copy.label.any, 'Uses their focus')
    assert.notEqual(copy.hint.any, RING_HINT.any)
  })

  it('changes only the inner ring', () => {
    const copy = ringCopy('b')
    for (const ring of ['hours', 'ask', 'none'] as const) {
      assert.equal(copy.label[ring], RING_LABEL[ring])
      assert.equal(copy.hint[ring], RING_HINT[ring])
    }
  })
})
