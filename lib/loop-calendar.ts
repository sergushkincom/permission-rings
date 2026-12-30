import { DAYS, people, type Slot } from './loop-data'

/** Interview window drawn on the week. 09:00–17:00 covers every booked and held time. */
export const WEEK_START_MIN = 9 * 60
export const WEEK_END_MIN = 17 * 60
export const WEEK_SPAN_MIN = WEEK_END_MIN - WEEK_START_MIN

export const WEEK_HOURS = [9, 10, 11, 12, 13, 14, 15, 16] as const

/** Wednesday 12 Nov, the day the loop screen is set on. */
export const TODAY_DAY = 1

export type CalendarKind = 'confirmed' | 'declined'

export type CalendarEvent = {
  slotId: string
  name: string
  personName: string | null
  day: number
  time: string
  minutes: number
  duration: number
  kind: CalendarKind
  overFocus?: boolean
}

export function minutesOf(time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function durationOf(meta: string) {
  const match = meta.match(/(\d+)\s*min/)
  return match ? Number(match[1]) : 60
}

export function endTime(time: string, duration: number) {
  const end = minutesOf(time) + duration
  const hours = Math.floor(end / 60)
  const minutes = end % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

export function dayParts(day: number) {
  const label = DAYS[day] ?? ''
  const [weekday, date, month] = label.split(' ')
  return { weekday: weekday ?? '', date: date ?? '', month: month ?? '', label }
}

/** Monday-start weeks. A gap sits between Fri 14 Nov and Mon 17 Nov. */
export function weekBand(day: number) {
  return day <= 3 ? 0 : 1
}

export function calendarEvents(slots: Slot[]): CalendarEvent[] {
  const events: CalendarEvent[] = []
  for (const slot of slots) {
    const duration = durationOf(slot.meta)
    if (slot.state.kind === 'confirmed') {
      events.push({
        slotId: slot.id,
        name: slot.name,
        personName: slot.person ? (people[slot.person]?.name ?? null) : null,
        day: slot.state.day,
        time: slot.state.time,
        minutes: minutesOf(slot.state.time),
        duration,
        kind: 'confirmed',
        overFocus: slot.state.overFocus,
      })
    } else if (slot.state.kind === 'declined' && slot.heldAt) {
      events.push({
        slotId: slot.id,
        name: slot.name,
        personName: people[slot.state.by]?.name ?? null,
        day: slot.heldAt.day,
        time: slot.heldAt.time,
        minutes: minutesOf(slot.heldAt.time),
        duration,
        kind: 'declined',
      })
    }
  }
  return events
}

export function eventsOnDay(events: CalendarEvent[], day: number) {
  return events.filter((event) => event.day === day).sort((a, b) => a.minutes - b.minutes)
}

export function eventBox(event: CalendarEvent) {
  const top = ((event.minutes - WEEK_START_MIN) / WEEK_SPAN_MIN) * 100
  const height = (event.duration / WEEK_SPAN_MIN) * 100
  return { top: `${top}%`, height: `${height}%` }
}

export function hourOffset(hour: number) {
  return ((hour * 60 - WEEK_START_MIN) / WEEK_SPAN_MIN) * 100
}

/** Signature used to notice a confirm or a move. */
export function slotPlace(slot: Slot) {
  if (slot.state.kind === 'confirmed') return `confirmed:${slot.state.day}:${slot.state.time}`
  if (slot.state.kind === 'declined') return `declined:${slot.heldAt?.day ?? ''}:${slot.heldAt?.time ?? ''}`
  return slot.state.kind
}
