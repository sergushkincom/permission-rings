'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ThemeSwitch } from '@/components/theme-switch'
import {
  NOW_LABEL,
  candidate,
  loopOutlook,
  people,
  type Replacement,
  type Slot,
  type TimeOption,
} from '@/lib/loop-data'
import { listNames, slotsFor } from '@/lib/loop-rings'
import { CONTEXTS, initialPolicies } from '@/lib/rings'
import { SHARE_PARAM, decodeShare } from '@/lib/share'
import { StateLine } from './state-line'
import { SlotCard } from './slot-card'
import { AgentPlan, PlanChoice, type PlanRow } from './agent-plan'
import { WeekCalendar } from './week-calendar'

const RETRIES = ['once', 'twice'] as const
const FALLBACKS = ['lukas', 'dana'] as const
const HAND_BACK = ['you', 'Hannah Vogel'] as const

const cycle = <T,>(list: readonly T[], current: T) => list[(list.indexOf(current) + 1) % list.length]

export function LoopScreen({ share = null }: { share?: string | null }) {
  const [shared] = useState(() => decodeShare(share))
  const context = shared?.context ?? 'normal'
  const week = CONTEXTS.find((c) => c.key === context)?.label ?? ''
  const [slots, setSlots] = useState<Slot[]>(() => slotsFor(context, shared?.policies ?? initialPolicies()))
  const [retries, setRetries] = useState<(typeof RETRIES)[number]>('once')
  const [fallback, setFallback] = useState<(typeof FALLBACKS)[number]>('lukas')
  const [handBack, setHandBack] = useState<(typeof HAND_BACK)[number]>('you')

  const outlook = loopOutlook(slots)

  const update = (slotId: string, change: (slot: Slot) => Slot) =>
    setSlots((all) => all.map((s) => (s.id === slotId ? change(s) : s)))

  const approve = (slotId: string) =>
    update(slotId, (s) =>
      s.approveAt
        ? {
            ...s,
            state: { kind: 'confirmed', ...s.approveAt, note: `Approved by you ${NOW_LABEL}, inside open hours` },
          }
        : s,
    )

  const book = (slotId: string, option: TimeOption, how: 'moved' | 'booked') =>
    update(slotId, (s) => ({
      ...s,
      state: { kind: 'confirmed', ...option, note: `${how === 'moved' ? 'Moved' : 'Booked'} by you ${NOW_LABEL}` },
    }))

  const choose = (slotId: string, r: Replacement) =>
    update(slotId, (s) => ({
      ...s,
      person: r.person,
      state: {
        kind: 'confirmed',
        day: r.day,
        time: r.time,
        note: `Chosen by you ${NOW_LABEL}, ${r.facts[1].toLowerCase()}`,
      },
    }))

  const hiringManager = slots.find((s) => s.id === 'hiring-manager')
  const coding = slots.find((s) => s.id === 'coding')
  const waitingFor = slots.flatMap((s) =>
    s.state.kind === 'waiting' && s.person ? [people[s.person].name.split(' ')[0]] : [],
  )
  const anythingOpen = outlook.confirmed < outlook.total

  const rows: PlanRow[] = []
  if (waitingFor.length > 0) {
    rows.push({
      at: 'Thu 09:00',
      text: (
        <>
          Asks {listNames(waitingFor)} again,{' '}
          <PlanChoice value={retries} label="How often to ask" onCycle={() => setRetries(cycle(RETRIES, retries))} />.
        </>
      ),
    })
    if (hiringManager?.state.kind === 'waiting') {
      rows.push({
        at: 'Thu 17:00',
        text: (
          <>
            If no answer, proposes{' '}
            <PlanChoice
              value={people[fallback].name}
              label="Who to propose instead"
              onCycle={() => setFallback(cycle(FALLBACKS, fallback))}
            />{' '}
            for the hiring manager slot.
          </>
        ),
      })
    }
  } else if (coding?.state.kind === 'declined') {
    rows.push({ at: 'Thu 09:00', text: 'Holds the coding slot open until you choose an interviewer.' })
  }
  if (anythingOpen) {
    rows.push({
      at: 'Fri 09:00',
      text: (
        <>
          Stops asking and hands the loop back to{' '}
          <PlanChoice value={handBack} label="Who gets the loop back" onCycle={() => setHandBack(cycle(HAND_BACK, handBack))} />.
        </>
      ),
    })
  } else {
    rows.push({ at: 'Wed 18:30', text: `Sends ${candidate.name.split(' ')[0]} the confirmed schedule.` })
  }

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-[1180px] flex-1 flex-col gap-6 px-4 py-6 sm:px-8 sm:py-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <h1 className="text-xl leading-7 font-semibold text-foreground">{candidate.name}</h1>
          <p className="text-[13px] leading-[18px] text-muted-foreground">{candidate.detail}</p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-[13px] leading-[18px] text-muted-foreground">
            {week} rings
            <Link
              href={shared ? `/?${SHARE_PARAM}=${share}` : '/'}
              className="relative rounded-sm font-medium text-settled underline-offset-4 after:absolute after:-inset-x-1 after:-inset-y-2 after:content-[''] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-settled"
            >
              Change rings
            </Link>
          </p>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-3 sm:shrink-0">
          <span className="max-w-full rounded-full border border-strong px-3 py-1 text-[13px] leading-[18px] text-foreground">
            {candidate.target}
          </span>
          <ThemeSwitch />
        </div>
      </header>

      <StateLine {...outlook} />

      <WeekCalendar slots={slots} />

      <section aria-label="Interviews in the loop">
        <ul className="flex flex-col gap-3">
          {slots.map((slot) => (
            <SlotCard key={slot.id} slot={slot} onApprove={approve} onBook={book} onChoose={choose} />
          ))}
        </ul>
      </section>

      <AgentPlan rows={rows} editable={anythingOpen} />
    </main>
  )
}
