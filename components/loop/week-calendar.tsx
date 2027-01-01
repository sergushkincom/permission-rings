'use client'

/**
 * Week grid adapted from Kibo UI Calendar (MIT, Copyright (c) 2023 — Present
 * shadcnblocks): day columns, items grouped onto a day, a status mark, and a
 * truncated name. This view is a timed week for one candidate, not a month.
 * https://www.kibo-ui.com/components/calendar
 */

import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  TODAY_DAY,
  WEEK_HOURS,
  calendarEvents,
  dayParts,
  endTime,
  eventBox,
  eventsOnDay,
  hourOffset,
  slotPlace,
  weekBand,
  type CalendarEvent,
} from '@/lib/loop-calendar'
import { DAYS, candidate, type Slot } from '@/lib/loop-data'
import { TIMING, useReducedMotion } from '@/lib/motion'

type WeekCalendarProps = {
  slots: Slot[]
}

type Flight = {
  slotId: string
  from: DOMRect
  to: DOMRect
  event: CalendarEvent
}

const EASE = (t: number) => 1 - Math.pow(1 - t, 3)

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function shortName(name: string) {
  if (name === 'System design') return 'Design'
  if (name === 'Product sense') return 'Product'
  if (name === 'Hiring manager') return 'Hiring'
  return name
}

function chipLabel(event: CalendarEvent) {
  const when = `${DAYS[event.day]}, ${event.time}–${endTime(event.time, event.duration)}`
  if (event.kind === 'declined') {
    return `${event.name}, declined, held ${when}`
  }
  const who = event.personName ? ` with ${event.personName}` : ''
  const focus = event.overFocus ? ', over focus time' : ''
  return `${event.name}${who}, ${when}${focus}`
}

function EventChip({
  event,
  flying,
  land,
}: {
  event: CalendarEvent
  flying: boolean
  land: boolean
}) {
  const declined = event.kind === 'declined'
  return (
    <div
      data-cal-event={event.slotId}
      data-cal-kind={event.kind}
      aria-label={chipLabel(event)}
      className={[
        'absolute inset-x-px overflow-hidden rounded-md px-1 py-0.5 sm:inset-x-1 sm:px-2',
        declined
          ? 'border border-dashed border-alert/80 bg-alert-soft/70 text-alert-deep'
          : 'border border-settled/20 bg-settled-soft text-foreground shadow-xs',
        flying ? 'opacity-0' : 'opacity-100',
        land && !flying ? 'cal-land' : '',
      ].join(' ')}
      style={eventBox(event)}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-1 left-0 w-0.5 rounded-full ${declined ? 'bg-alert' : 'bg-settled'}`}
      />
      <p className="pl-0.5 text-[10px] leading-3 font-semibold tabular-nums sm:truncate sm:pl-1 sm:text-[11px] sm:leading-4">
        {event.time}
        <span className="hidden font-medium text-muted-foreground sm:inline">
          {' '}
          – {endTime(event.time, event.duration)}
        </span>
      </p>
      <p className="pl-0.5 text-[10px] leading-3 font-medium sm:truncate sm:pl-1 sm:text-[12px] sm:leading-4">
        <span className="sm:hidden">{shortName(event.name)}</span>
        <span className="hidden sm:inline">{event.name}</span>
      </p>
    </div>
  )
}

function FlightChip({ flight }: { flight: Flight }) {
  const node = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = node.current
    if (!el) return
    const { from, to } = flight
    const start = performance.now()
    let frame = 0

    const paint = (t: number) => {
      const e = EASE(t)
      const x = from.left + (to.left - from.left) * e
      const y = from.top + (to.top - from.top) * e
      const w = from.width + (to.width - from.width) * e
      const h = from.height + (to.height - from.height) * e
      const lift = Math.sin(Math.PI * t) * 10
      el.style.transform = `translate(${x}px, ${y - lift}px)`
      el.style.width = `${Math.max(w, 8)}px`
      el.style.height = `${Math.max(h, 8)}px`
      el.style.opacity = t < 0.08 ? String(0.55 + t * 5) : '1'
    }

    paint(0)
    const tick = (now: number) => {
      const t = Math.min((now - start) / TIMING.fly, 1)
      paint(t)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [flight])

  const event = flight.event
  return (
    <div
      ref={node}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-40 overflow-hidden rounded-xl border border-settled/25 bg-card px-3 py-2 shadow-float"
    >
      <span aria-hidden="true" className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-settled" />
      <p className="truncate pl-1 text-[13px] leading-4 font-semibold tabular-nums text-foreground">
        {event.time} – {endTime(event.time, event.duration)}
      </p>
      <p className="truncate pl-1 text-[13px] leading-4 font-medium text-foreground">
        {event.name}
        {event.personName ? <span className="font-normal text-muted-foreground"> · {event.personName}</span> : null}
      </p>
    </div>
  )
}

function placeMap(slots: Slot[]) {
  return new Map(slots.map((slot) => [slot.id, slotPlace(slot)]))
}

function arrivedId(before: Map<string, string>, after: Map<string, string>, events: CalendarEvent[]) {
  let found: string | null = null
  for (const event of events) {
    if (event.kind !== 'confirmed') continue
    if (before.get(event.slotId) !== after.get(event.slotId)) found = event.slotId
  }
  return found
}

export function WeekCalendar({ slots }: WeekCalendarProps) {
  const reduced = useReducedMotion()
  const events = useMemo(() => calendarEvents(slots), [slots])
  const places = useMemo(() => placeMap(slots), [slots])
  const [seen, setSeen] = useState(places)
  const [flight, setFlight] = useState<Flight | null>(null)
  const [flyingId, setFlyingId] = useState<string | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)

  if (places !== seen) {
    const next = arrivedId(seen, places, events)
    setSeen(places)
    if (next) {
      setFlyingId(next)
      setFresh(null)
    }
  }

  useLayoutEffect(() => {
    if (!flyingId) return
    const next = events.find((event) => event.slotId === flyingId && event.kind === 'confirmed')
    if (!next) {
      const clear = requestAnimationFrame(() => setFlyingId(null))
      return () => cancelAnimationFrame(clear)
    }

    if (reduced || prefersReducedMotion()) {
      const settle = requestAnimationFrame(() => {
        setFlyingId(null)
        setFlight(null)
        setFresh(flyingId)
      })
      return () => cancelAnimationFrame(settle)
    }

    const card = document.querySelector(`[data-slot-card="${flyingId}"]`)
    const dest = document.querySelector(`[data-cal-event="${flyingId}"]`)
    if (!(card instanceof HTMLElement) || !(dest instanceof HTMLElement)) {
      const miss = requestAnimationFrame(() => setFlyingId(null))
      return () => cancelAnimationFrame(miss)
    }

    const destBox = dest.getBoundingClientRect()
    if (destBox.top < 12 || destBox.bottom > window.innerHeight - 12) {
      dest.scrollIntoView({ block: 'center', inline: 'nearest' })
    }
    const cardBox = card.getBoundingClientRect()
    const width = Math.min(228, Math.max(168, cardBox.width * 0.32))
    const height = 56
    const from = new DOMRect(
      cardBox.left + 18,
      cardBox.top + Math.max(10, (cardBox.height - height) / 2),
      width,
      height,
    )
    const to = dest.getBoundingClientRect()
    const start = requestAnimationFrame(() => {
      setFlight({ slotId: flyingId, from, to, event: next })
    })

    const done = window.setTimeout(() => {
      setFlight(null)
      setFlyingId(null)
      setFresh(flyingId)
    }, TIMING.fly + 40)
    return () => {
      cancelAnimationFrame(start)
      window.clearTimeout(done)
    }
  }, [events, flyingId, reduced])

  const confirmedCount = events.filter((event) => event.kind === 'confirmed').length
  const declinedCount = events.filter((event) => event.kind === 'declined').length

  return (
    <section
      aria-labelledby="week-heading"
      className="overflow-hidden rounded-xl border border-hairline bg-card shadow-xs"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-b border-hairline px-4 py-3 sm:px-5">
        <div>
          <h2 id="week-heading" className="text-sm leading-5 font-semibold text-foreground">
            {candidate.name.split(' ')[0]}&apos;s week
          </h2>
          <p className="text-[13px] leading-[18px] text-muted-foreground">
            {confirmedCount} booked
            {declinedCount > 0 ? ` · ${declinedCount} declined hold` : ''}
            {' · '}
            11–18 Nov
          </p>
        </div>
        <p className="flex items-center gap-3 text-[12px] leading-4 text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2 w-3 rounded-[2px] bg-settled" />
            Confirmed
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2 w-3 rounded-[2px] border border-dashed border-alert" />
            Declined
          </span>
        </p>
      </div>

      <div className="px-2 pt-3 pb-4 sm:px-4 sm:pt-4 sm:pb-5">
        <div className="grid grid-cols-[28px_repeat(6,minmax(0,1fr))] sm:grid-cols-[40px_repeat(6,minmax(0,1fr))]">
          <div />
          {DAYS.map((day, index) => {
            const parts = dayParts(index)
            const today = index === TODAY_DAY
            const nextWeek = weekBand(index) === 1 && weekBand(index - 1) === 0
            return (
              <div
                key={day}
                className={`min-w-0 px-0.5 pb-2 text-center sm:px-1 ${nextWeek ? 'border-l border-dashed border-hairline' : ''}`}
              >
                <p
                  className={`text-[10px] leading-3 font-medium tracking-wide uppercase sm:text-[11px] sm:leading-4 ${
                    today ? 'text-settled' : 'text-muted-foreground'
                  }`}
                >
                  {parts.weekday}
                </p>
                <p
                  className={`mx-auto mt-0.5 grid size-6 place-items-center rounded-full text-[12px] leading-4 font-semibold tabular-nums sm:size-7 sm:text-[13px] ${
                    today ? 'bg-settled text-primary-foreground dark:text-background' : 'text-foreground'
                  }`}
                >
                  {parts.date}
                </p>
              </div>
            )
          })}
        </div>

        <div className="grid grid-cols-[28px_repeat(6,minmax(0,1fr))] pt-1.5 sm:grid-cols-[40px_repeat(6,minmax(0,1fr))]">
          <div className="relative h-[392px] sm:h-[448px]">
            {WEEK_HOURS.map((hour) => (
              <span
                key={hour}
                className={`absolute right-1 text-[10px] leading-3 tabular-nums text-muted-foreground sm:right-1.5 sm:text-[11px] ${
                  hour === 9 ? '' : '-translate-y-1/2'
                }`}
                style={{ top: `${hourOffset(hour)}%` }}
              >
                {String(hour).padStart(2, '0')}
              </span>
            ))}
            <span
              className="absolute right-1 bottom-0 text-[10px] leading-3 tabular-nums text-muted-foreground sm:right-1.5 sm:text-[11px]"
            >
              17
            </span>
          </div>

          {DAYS.map((day, index) => {
            const today = index === TODAY_DAY
            const nextWeek = weekBand(index) === 1 && weekBand(index - 1) === 0
            const dayEvents = eventsOnDay(events, index)
            return (
              <div
                key={day}
                data-cal-day={index}
                className={`relative h-[392px] border-l border-hairline sm:h-[448px] ${
                  today ? 'bg-settled-soft/60' : ''
                } ${nextWeek ? 'border-dashed' : ''}`}
              >
                {WEEK_HOURS.map((hour) => (
                  <span
                    key={hour}
                    aria-hidden="true"
                    className="absolute inset-x-0 border-t border-hairline/80"
                    style={{ top: `${hourOffset(hour)}%` }}
                  />
                ))}
                {dayEvents.map((event) => (
                  <EventChip
                    key={`${event.slotId}-${event.kind}-${event.time}`}
                    event={event}
                    flying={flyingId === event.slotId}
                    land={fresh === event.slotId}
                  />
                ))}
              </div>
            )
          })}
        </div>
      </div>

      {flight && typeof document !== 'undefined' ? createPortal(<FlightChip flight={flight} />, document.body) : null}
    </section>
  )
}
