import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  calendarEvents,
  durationOf,
  endTime,
  eventBox,
  eventsOnDay,
  minutesOf,
  slotPlace,
  weekBand,
} from './loop-calendar'
import { initialSlots, type Slot } from './loop-data'

describe('loop calendar', () => {
  it('reads minutes, duration, and the end of a slot', () => {
    assert.equal(minutesOf('10:00'), 600)
    assert.equal(minutesOf('14:30'), 870)
    assert.equal(durationOf('60 min · Engineering'), 60)
    assert.equal(durationOf('45 min · Product'), 45)
    assert.equal(endTime('14:00', 45), '14:45')
  })

  it('places confirmed meetings and keeps a declined hold as its own event', () => {
    const events = calendarEvents(initialSlots)
    assert.deepEqual(
      events.map((event) => [event.slotId, event.kind, event.day, event.time]),
      [
        ['system-design', 'confirmed', 2, '10:00'],
        ['product-sense', 'confirmed', 2, '14:00'],
        ['coding', 'declined', 2, '11:30'],
      ],
    )
    assert.equal(eventsOnDay(events, 2).length, 3)
    assert.equal(eventsOnDay(events, 0).length, 0)
  })

  it('drops the declined outline once that slot is booked', () => {
    const booked: Slot[] = initialSlots.map((slot) =>
      slot.id === 'coding'
        ? {
            ...slot,
            person: 'nadia',
            state: { kind: 'confirmed', day: 2, time: '11:30', note: 'Booked by you Wed 18:04' },
          }
        : slot,
    )
    const events = calendarEvents(booked)
    assert.equal(
      events.some((event) => event.kind === 'declined'),
      false,
    )
    assert.equal(events.find((event) => event.slotId === 'coding')?.kind, 'confirmed')
  })

  it('maps a 10:00 hour-long meeting onto the 09:00–17:00 grid', () => {
    const box = eventBox({
      slotId: 'system-design',
      name: 'System design',
      personName: 'Arjun Rao',
      day: 2,
      time: '10:00',
      minutes: 600,
      duration: 60,
      kind: 'confirmed',
    })
    assert.equal(box.top, '12.5%')
    assert.equal(box.height, '12.5%')
  })

  it('splits the interview window into this week and the next', () => {
    assert.equal(weekBand(0), 0)
    assert.equal(weekBand(3), 0)
    assert.equal(weekBand(4), 1)
    assert.equal(slotPlace(initialSlots[0]), 'confirmed:2:10:00')
    assert.equal(slotPlace(initialSlots[3]), 'declined:2:11:30')
  })
})
