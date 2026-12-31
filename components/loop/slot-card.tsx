'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { DAYS, people, type Replacement, type Slot, type TimeOption } from '@/lib/loop-data'
import { PersonCell } from './person-cell'
import { TimePicker } from './time-picker'
import { ReplacementList } from './replacement-list'

type SlotCardProps = {
  slot: Slot
  onApprove: (slotId: string) => void
  onBook: (slotId: string, option: TimeOption, how: 'moved' | 'booked') => void
  onChoose: (slotId: string, replacement: Replacement) => void
}

type Panel = 'picker' | 'replacements' | null
type OpenKind = 'waiting' | 'declined'

const BAR = {
  confirmed: 'bg-settled',
  waiting: 'bg-strong',
  declined: 'bg-alert',
} as const

const actionClass =
  'rounded-sm text-[13px] leading-5 font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-settled'

export function SlotCard({ slot, onApprove, onBook, onChoose }: SlotCardProps) {
  const { state } = slot
  const [panel, setPanel] = useState<Panel>(null)
  const [trackedKind, setTrackedKind] = useState(state.kind)
  const [settledFrom, setSettledFrom] = useState<OpenKind | null>(null)

  if (state.kind !== trackedKind) {
    setTrackedKind(state.kind)
    if (trackedKind !== 'confirmed' && state.kind === 'confirmed') {
      setSettledFrom(trackedKind)
    }
  }

  const showSettle = state.kind === 'confirmed' && settledFrom !== null
  const toggle = (next: Exclude<Panel, null>) => setPanel((p) => (p === next ? null : next))
  const person = slot.person ? people[slot.person] : null
  const panelId = `${slot.id}-panel`

  return (
    <li
      data-slot-card={slot.id}
      className={`flex overflow-hidden rounded-xl border border-hairline bg-card shadow-xs${showSettle ? ' anim-slot-settle' : ''}`}
    >
      <div aria-hidden="true" className={`relative w-1 shrink-0 ${showSettle ? BAR[settledFrom] : BAR[state.kind]}`}>
        {showSettle && <span className="anim-slot-stripe absolute inset-0 bg-settled" />}
      </div>
      <div className="min-w-0 flex-1 px-4 py-4 sm:px-5">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[170px_230px_minmax(0,1fr)_auto] lg:items-center lg:gap-6">
          <div>
            <h3 className="text-sm leading-5 font-semibold text-foreground">{slot.name}</h3>
            <p className="text-[13px] leading-[18px] text-muted-foreground">{slot.meta}</p>
          </div>

          <PersonCell person={person} />

          <div className="min-w-0">
            {state.kind === 'confirmed' && (
              <>
                <p className="flex items-center gap-1.5 text-sm leading-5 font-semibold tabular-nums text-foreground">
                  {DAYS[state.day]}, {state.time}
                  {showSettle && (
                    <Check
                      aria-hidden="true"
                      strokeWidth={2.25}
                      className="anim-slot-check size-3.5 shrink-0 text-settled"
                    />
                  )}
                </p>
                <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] leading-[18px] text-muted-foreground">
                  {state.overFocus ? (
                    <>
                      {state.note.split(', over focus time')[0]},
                      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-settled" />
                      over focus time
                    </>
                  ) : (
                    state.note
                  )}
                </p>
              </>
            )}
            {state.kind === 'waiting' && person && (
              <>
                <p className="text-sm leading-5 text-foreground">
                  Asked {person.name} {state.askedAgo}
                </p>
                <p className="text-[13px] leading-[18px] text-muted-foreground">{state.detail}</p>
              </>
            )}
            {state.kind === 'declined' && (
              <>
                <p className="text-sm leading-5 text-foreground">
                  {people[state.by].name} declined {state.when}
                </p>
                <p className="text-[13px] leading-[18px] text-muted-foreground">{state.reason}</p>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 lg:justify-end">
            {state.kind === 'confirmed' && (
              <button
                type="button"
                className={actionClass}
                aria-expanded={panel === 'picker'}
                aria-controls={panelId}
                onClick={() => toggle('picker')}
              >
                Move
              </button>
            )}
            {state.kind === 'waiting' && person && (
              <>
                <button
                  type="button"
                  className={`${actionClass} text-settled`}
                  onClick={() => onApprove(slot.id)}
                >
                  Approve for {person.name.split(' ')[0]}
                </button>
                {slot.replacements.length > 0 && (
                  <button
                    type="button"
                    className={actionClass}
                    aria-expanded={panel === 'replacements'}
                    aria-controls={panelId}
                    onClick={() => toggle('replacements')}
                  >
                    Pick someone else
                  </button>
                )}
                <button
                  type="button"
                  className={actionClass}
                  aria-expanded={panel === 'picker'}
                  aria-controls={panelId}
                  onClick={() => toggle('picker')}
                >
                  Book it myself
                </button>
              </>
            )}
            {state.kind === 'declined' && (
              <button
                type="button"
                className={actionClass}
                aria-expanded={panel === 'replacements'}
                aria-controls={panelId}
                onClick={() => toggle('replacements')}
              >
                {panel === 'replacements' ? 'Hide replacements' : 'See replacements'}
              </button>
            )}
          </div>
        </div>

        {panel && (
          <div id={panelId} className="mt-4 border-t border-hairline pt-4">
            {panel === 'picker' && (
              <TimePicker
                slotName={slot.name}
                options={slot.times.filter(
                  (t) => !(state.kind === 'confirmed' && t.day === state.day && t.time === state.time),
                )}
                onPick={(option) => {
                  onBook(slot.id, option, state.kind === 'confirmed' ? 'moved' : 'booked')
                  setPanel(null)
                }}
                onCancel={() => setPanel(null)}
              />
            )}
            {panel === 'replacements' && (
              <ReplacementList
                replacements={slot.replacements}
                onChoose={(r) => {
                  onChoose(slot.id, r)
                  setPanel(null)
                }}
              />
            )}
          </div>
        )}
      </div>
    </li>
  )
}
