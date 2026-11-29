import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import type { ContextKey, RingKey } from './panel-data'
import { initialPolicies, type Policies } from './rings'
import { decodeShare, encodeShare, shareParam } from './share'

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

function place(policies: Policies, id: string, context: ContextKey, ring: RingKey) {
  policies[id] = { ...policies[id], [context]: ring }
}

describe('share link', () => {
  it('leaves the built-in arrangement out of the URL and still reads that token', () => {
    const policies = initialPolicies()
    const token = encodeShare('normal', policies)
    assert.ok(token)
    assert.equal(token.length, 18)
    assert.match(token, /^[A-Za-z0-9_-]+$/)
    assert.equal(shareParam('normal', policies), null)

    const decoded = decodeShare(token)
    assert.ok(decoded)
    assert.equal(decoded.context, 'normal')
    assert.deepEqual(decoded.policies, policies)
  })

  it('round-trips the open context and a move in every context', () => {
    const policies = initialPolicies()
    place(policies, 'p01', 'normal', 'any')
    place(policies, 'p03', 'release', 'hours')
    place(policies, 'p14', 'sprint', 'ask')
    place(policies, 'x2', 'release', 'ask')
    place(policies, 'x3', 'normal', 'ask')

    for (const context of ['normal', 'release', 'sprint'] as const) {
      const token = shareParam(context, policies)
      assert.ok(token)
      assert.equal(token.length, 18)
      const decoded = decodeShare(token)
      assert.ok(decoded)
      assert.equal(decoded.context, context)
      assert.deepEqual(decoded.policies, policies)
    }
  })

  it('changes the token when only the open context changes', () => {
    const policies = initialPolicies()
    const release = shareParam('release', policies)
    const sprint = shareParam('sprint', policies)
    assert.ok(release)
    assert.ok(sprint)
    assert.notEqual(release, sprint)
    assert.equal(decodeShare(release)?.context, 'release')
    assert.equal(decodeShare(sprint)?.context, 'sprint')
  })

  it('ignores a bad token, an illegal ring, a moved lock, and dirty padding', () => {
    const seeded = encodeShare('normal', initialPolicies())
    assert.ok(seeded)
    assert.equal(decodeShare(null), null)
    assert.equal(decodeShare(''), null)
    assert.equal(decodeShare('not-valid'), null)
    assert.equal(decodeShare(`${seeded}A`), null)
    assert.equal(decodeShare(seeded.slice(0, -1)), null)
    assert.equal(decodeShare(`${seeded.slice(0, -1)}+`), null)

    const personOnNone = initialPolicies()
    place(personOnNone, 'p01', 'normal', 'none')
    assert.equal(decodeShare(encodeShare('normal', personOnNone)), null)

    const outsideOnAny = initialPolicies()
    place(outsideOnAny, 'x1', 'sprint', 'any')
    assert.equal(decodeShare(encodeShare('sprint', outsideOnAny)), null)

    const movedLock = initialPolicies()
    place(movedLock, 'p02', 'normal', 'hours')
    assert.equal(decodeShare(encodeShare('normal', movedLock)), null)

    const first = ALPHABET.indexOf(seeded[0])
    const badContext = ALPHABET[(0b11 << 4) | (first & 0b001111)] + seeded.slice(1)
    assert.equal(decodeShare(badContext), null)

    const last = ALPHABET.indexOf(seeded[seeded.length - 1])
    assert.equal(last & 0b1111, 0)
    const dirtyPadding = seeded.slice(0, -1) + ALPHABET[last | 0b0001]
    assert.equal(decodeShare(dirtyPadding), null)
  })
})
