import { initialSlots, people, type Replacement, type Slot, type TimeOption } from './loop-data'
import type { ContextKey, RingKey } from './panel-data'
import type { Policies } from './rings'

/** When the scheduler can book this slot without asking: in open hours, or over focus time. */
const BOOKINGS: Record<string, { hours: TimeOption; any: TimeOption }> = {
  'system-design': { hours: { day: 2, time: '10:00' }, any: { day: 2, time: '09:00' } },
  'product-sense': { hours: { day: 2, time: '14:00' }, any: { day: 2, time: '13:00' } },
  'hiring-manager': { hours: { day: 2, time: '16:00' }, any: { day: 2, time: '15:00' } },
}

const BOOKED = 'Booked Tue 11:04'

const RING_FACT: Record<RingKey, string> = {
  any: 'Can book over your focus',
  hours: 'In your open-hours ring',
  ask: 'Ask first, so it is your call',
  none: 'Not bookable',
}

/** The ring a person on the loop screen sits on in the open week. */
export function ringOf(personKey: string, context: ContextKey, policies: Policies): RingKey {
  return policies[people[personKey].id][context]
}

function applyRing(slot: Slot, ring: RingKey): Slot {
  const booking = BOOKINGS[slot.id]
  if (!booking) return slot
  if (ring === 'any') {
    return { ...slot, state: { kind: 'confirmed', ...booking.any, note: `${BOOKED}, over focus time`, overFocus: true } }
  }
  if (ring === 'hours') {
    return { ...slot, state: { kind: 'confirmed', ...booking.hours, note: `${BOOKED}, inside open hours` } }
  }
  if (slot.state.kind === 'waiting') return slot
  return {
    ...slot,
    approveAt: booking.hours,
    ifNothingChanges: 5,
    // Booked Tue 11:04 becomes asked Tue 11:04, and the screen is set on Wed 18:04.
    state: { kind: 'waiting', askedAgo: '31 hours ago', detail: 'No reply yet.' },
  }
}

const withFact = (replacement: Replacement, ring: RingKey): Replacement => ({
  ...replacement,
  facts: [replacement.facts[0], RING_FACT[ring]],
})

/**
 * What the scheduler has done with one arrangement by Wed 18:04. Any time and
 * open hours are booked, ask first is still waiting for you. A slot somebody
 * declined stays open whatever their ring is.
 */
export function slotsFor(context: ContextKey, policies: Policies): Slot[] {
  return initialSlots.map((slot) => {
    const ringed = slot.person ? applyRing(slot, ringOf(slot.person, context, policies)) : slot
    return {
      ...ringed,
      replacements: slot.replacements.map((r) => withFact(r, ringOf(r.person, context, policies))),
    }
  })
}

/** "Jonas", "Jonas and Arjun", "Jonas, Arjun and Ines". */
export function listNames(names: string[]) {
  if (names.length < 2) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}
