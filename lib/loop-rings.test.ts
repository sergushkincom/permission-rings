import assert from 'node:assert/strict'
import test from 'node:test'
import { initialSlots, loopOutlook } from './loop-data'
import { listNames, slotsFor } from './loop-rings'
import { initialPolicies, type Policies } from './rings'
import type { RingKey } from './panel-data'

const move = (id: string, ring: RingKey): Policies => {
  const policies = initialPolicies()
  policies[id] = { ...policies[id], normal: ring }
  return policies
}
const slot = (id: string, policies: Policies, context: 'normal' | 'release' | 'sprint' = 'normal') =>
  slotsFor(context, policies).find((s) => s.id === id)!

test('the built-in arrangement is the loop written in loop-data', () => {
  assert.deepEqual(slotsFor('normal', initialPolicies()), initialSlots)
})

test('moving Jonas inward books the hiring manager slot', () => {
  const hours = slot('hiring-manager', move('p01', 'hours')).state
  assert.equal(hours.kind, 'confirmed')
  assert.ok(hours.kind === 'confirmed' && hours.note.endsWith('inside open hours') && !hours.overFocus)
  const any = slot('hiring-manager', move('p01', 'any')).state
  assert.ok(any.kind === 'confirmed' && any.overFocus)
  assert.equal(loopOutlook(slotsFor('normal', move('p01', 'any'))).confirmed, 3)
})

test('moving somebody to ask first leaves their slot waiting for you', () => {
  const s = slot('system-design', move('p12', 'ask'))
  assert.equal(s.state.kind, 'waiting')
  assert.ok(s.approveAt)
  assert.equal(loopOutlook(slotsFor('normal', move('p12', 'ask'))).confirmed, 1)
})

test('each week uses its own rings', () => {
  assert.equal(loopOutlook(slotsFor('release', initialPolicies())).confirmed, 1)
  assert.equal(loopOutlook(slotsFor('sprint', initialPolicies())).confirmed, 3)
})

test('a declined slot stays open, and replacements name their ring', () => {
  const coding = slot('coding', initialPolicies(), 'release')
  assert.equal(coding.state.kind, 'declined')
  assert.deepEqual(coding.replacements.map((r) => r.facts[1]), ['Ask first, so it is your call', 'Ask first, so it is your call'])
})

test('names read as a sentence', () => {
  assert.equal(listNames(['Jonas']), 'Jonas')
  assert.equal(listNames(['Jonas', 'Arjun', 'Ines']), 'Jonas, Arjun and Ines')
})
