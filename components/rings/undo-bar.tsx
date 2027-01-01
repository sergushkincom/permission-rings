'use client'

import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent } from 'react'
import {
  UNDO_ENTER_MS,
  UNDO_FADE_MS,
  UNDO_HOLD_MS,
  UNDO_LIFETIME_MS,
  UNDO_MORPH_MS,
  msUntilNextUndoLabel,
  undoSecondsRemaining,
} from '@/lib/undo-countdown'
import { useReducedMotion } from '@/lib/motion'
import { cn } from '@/lib/utils'

const METER_STYLE = {
  '--undo-hold': `${UNDO_HOLD_MS}ms`,
  '--undo-enter': `${UNDO_ENTER_MS}ms`,
  '--undo-morph': `${UNDO_MORPH_MS}ms`,
} as CSSProperties

type UndoBarProps = {
  toast: { id: number; text: string } | null
  onUndo: () => void
  onExpire: () => void
}

type Clock = {
  id: number
  started: number
  pausedFor: number
  pausedAt: number | null
}

type ToastText = { id: number; text: string }

// The row's own width follows the shell while it eases, so measure the message
// and the actions separately. That stays correct while the message is clipped.
function measureUndoBar(root: HTMLElement, text: HTMLElement, actions: HTMLElement) {
  const row = actions.parentElement
  if (!row) return null
  const textWidth = text.getBoundingClientRect().width
  if (textWidth < 1) return null
  const rowStyle = getComputedStyle(row)
  const pad = (Number.parseFloat(rowStyle.paddingLeft) || 0) + (Number.parseFloat(rowStyle.paddingRight) || 0)
  const gapValue = Number.parseFloat(rowStyle.columnGap)
  const gap = Number.isFinite(gapValue) ? gapValue : 0
  const natural = Math.ceil(pad + gap + textWidth + actions.getBoundingClientRect().width)
  const parent = root.parentElement
  if (!parent) return { width: natural, capped: false }
  const parentStyle = getComputedStyle(parent)
  const parentPad =
    (Number.parseFloat(parentStyle.paddingLeft) || 0) + (Number.parseFloat(parentStyle.paddingRight) || 0)
  const cap = Math.floor(parent.clientWidth - parentPad)
  if (natural > cap) return { width: Math.max(cap, 0), capped: true }
  return { width: natural, capped: false }
}

// Memoized so a pause or a seconds tick does not rebuild the node and restart the bar.
// The fill remounts only when the undo itself changes, which starts the hold over.
const UndoMeter = memo(function UndoMeter({ resetKey }: { resetKey: number }) {
  return (
    <span aria-hidden="true" className="undo-meter pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden rounded-b-lg">
      <span key={resetKey} className="undo-meter-fill block h-full w-full bg-[#a4bcfd] dark:bg-settled-deep" />
    </span>
  )
})

export function UndoBar({ toast, onUndo, onExpire }: UndoBarProps) {
  const reduced = useReducedMotion()
  const [leavingId, setLeavingId] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(() => undoSecondsRemaining(0))
  const [width, setWidth] = useState<number | null>(null)
  const [capped, setCapped] = useState(false)
  const [tracked, setTracked] = useState<ToastText | null>(null)
  const [ghost, setGhost] = useState<ToastText | null>(null)
  const expireRef = useRef(onExpire)
  const rootRef = useRef<HTMLDivElement>(null)
  const textMeasureRef = useRef<HTMLSpanElement>(null)
  const actionsRef = useRef<HTMLSpanElement>(null)
  const clockRef = useRef<Clock | null>(null)
  const pausedRef = useRef(false)
  const hoverRef = useRef(false)
  const focusRef = useRef(false)

  const nextTrack = toast ? { id: toast.id, text: toast.text } : null
  if ((toast?.id ?? null) !== (tracked?.id ?? null) || (toast?.text ?? '') !== (tracked?.text ?? '')) {
    const previous = tracked
    setTracked(nextTrack)
    if (nextTrack && previous && nextTrack.text !== previous.text && !reduced) setGhost(previous)
    else setGhost(null)
    if (!nextTrack) {
      setWidth(null)
      setCapped(false)
    }
  } else if (reduced && ghost) {
    setGhost(null)
  }

  // Keep the latest onExpire without writing the ref during render.
  useEffect(() => {
    expireRef.current = onExpire
  })

  useEffect(() => {
    if (!ghost || reduced) return
    const timer = window.setTimeout(() => setGhost(null), UNDO_MORPH_MS)
    return () => window.clearTimeout(timer)
  }, [ghost, reduced])

  const id = toast?.id

  useLayoutEffect(() => {
    if (id === undefined) return
    const root = rootRef.current
    const text = textMeasureRef.current
    const actions = actionsRef.current
    if (!root || !text || !actions) return
    const next = measureUndoBar(root, text, actions)
    if (next === null) return
    const apply = () => {
      setWidth((current) => (current === next.width ? current : next.width))
      setCapped((current) => (current === next.capped ? current : next.capped))
    }
    // The first width lands before the shell has an inline width, with the ease
    // turned off so the bar does not grow in from nothing. A later change eases.
    if (root.style.width === '') {
      root.style.transition = 'none'
      apply()
      const frame = requestAnimationFrame(() => {
        if (root.isConnected) root.style.transition = ''
      })
      return () => cancelAnimationFrame(frame)
    }
    root.style.transition = ''
    apply()
  }, [id, toast?.text, reduced])

  function hold(nextHover: boolean | null, nextFocus: boolean | null) {
    if (nextHover !== null) hoverRef.current = nextHover
    if (nextFocus !== null) focusRef.current = nextFocus
    const next = hoverRef.current || focusRef.current
    if (next === pausedRef.current) return
    pausedRef.current = next
    setPaused(next)
  }

  function onPointerEnter() {
    hold(true, null)
  }

  function onPointerLeave() {
    hold(false, null)
  }

  function onFocus() {
    hold(null, true)
  }

  function onBlur(event: FocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget
    if (next instanceof Node && event.currentTarget.contains(next)) return
    hold(null, false)
  }

  useEffect(() => {
    if (id === undefined) {
      clockRef.current = null
      return
    }

    const now = performance.now()
    let clock = clockRef.current
    if (!clock || clock.id !== id) {
      const el = rootRef.current
      const hovered = el?.matches(':hover') ?? false
      const focused = !!el && el.contains(document.activeElement)
      hoverRef.current = hovered
      focusRef.current = focused
      const held = hovered || focused
      pausedRef.current = held
      setPaused(held)
      clock = { id, started: now, pausedFor: 0, pausedAt: held ? now : null }
      clockRef.current = clock
      setSecondsLeft(undoSecondsRemaining(0))
      setLeavingId(null)
    } else if (pausedRef.current) {
      if (clock.pausedAt === null) clock.pausedAt = now
    } else if (clock.pausedAt !== null) {
      clock.pausedFor += now - clock.pausedAt
      clock.pausedAt = null
    }

    let fadeTimer = 0
    let doneTimer = 0
    let tickTimer = 0
    let alive = true

    const elapsed = () => {
      const current = clockRef.current
      if (!current) return 0
      const t = performance.now()
      const open = current.pausedAt === null ? 0 : t - current.pausedAt
      return t - current.started - current.pausedFor - open
    }

    const clear = () => {
      window.clearTimeout(fadeTimer)
      window.clearTimeout(doneTimer)
      window.clearTimeout(tickTimer)
    }

    const arm = () => {
      clear()
      if (!alive || clockRef.current !== clock) return
      const gone = UNDO_LIFETIME_MS - elapsed()
      if (pausedRef.current) {
        if (reduced) {
          const secs = undoSecondsRemaining(elapsed())
          if (secs > 0) setSecondsLeft(secs)
        }
        setLeavingId((current) => (current === id ? null : current))
        return
      }
      if (gone <= 0) {
        setLeavingId(id)
        doneTimer = window.setTimeout(() => {
          if (alive) expireRef.current()
        }, UNDO_FADE_MS)
        return
      }
      if (reduced) {
        const secs = undoSecondsRemaining(elapsed())
        if (secs > 0) setSecondsLeft(secs)
        const wait = msUntilNextUndoLabel(elapsed())
        tickTimer = window.setTimeout(arm, wait > 0 ? wait : 1000)
      }
      fadeTimer = window.setTimeout(() => {
        if (!alive || pausedRef.current) return
        setLeavingId(id)
        doneTimer = window.setTimeout(() => {
          if (alive && !pausedRef.current) expireRef.current()
        }, UNDO_FADE_MS)
      }, gone)
    }

    arm()
    return () => {
      alive = false
      clear()
    }
  }, [id, paused, reduced])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      <span className="sr-only" aria-live="polite">
        {toast?.text ?? ''}
      </span>
      {toast && (
        <div
          ref={rootRef}
          data-undo-toast
          style={{ ...METER_STYLE, width: width === null ? undefined : `${width}px` }}
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
          onFocus={onFocus}
          onBlur={onBlur}
          className={cn(
            'undo-shell anim-undo-in pointer-events-auto relative h-11 max-w-full shrink-0 overflow-clip rounded-lg border border-hairline bg-tooltip text-[13px] leading-[18px] text-white',
            leavingId === toast.id && 'anim-undo-out',
            paused && 'undo-paused',
          )}
        >
          <span
            ref={textMeasureRef}
            className="pointer-events-none invisible absolute top-0 left-0 inline-block w-max whitespace-nowrap"
            aria-hidden="true"
          >
            {toast.text}
          </span>
          <div className="flex h-11 w-full items-center gap-6 px-4">
            <span className="relative min-w-0 flex-1">
              <span
                key={toast.id}
                data-undo-current=""
                aria-hidden="true"
                className={cn(
                  'block overflow-hidden whitespace-nowrap',
                  capped && 'text-ellipsis',
                  ghost && 'anim-undo-text-in',
                )}
              >
                {toast.text}
              </span>
              {ghost && (
                <span
                  key={ghost.id}
                  data-undo-outgoing=""
                  aria-hidden="true"
                  className={cn(
                    'anim-undo-text-out pointer-events-none absolute inset-x-0 top-0 overflow-hidden whitespace-nowrap',
                    capped && 'text-ellipsis',
                  )}
                >
                  {ghost.text}
                </span>
              )}
            </span>
            <span ref={actionsRef} className="flex shrink-0 items-center gap-3">
              <span className="undo-time tabular-nums text-white/70" aria-hidden="true">
                {secondsLeft}s
              </span>
              <button
                type="button"
                onClick={onUndo}
                className="font-semibold text-[#a4bcfd] dark:text-settled-deep underline-offset-4 outline-none hover:underline focus-visible:underline"
              >
                Undo
              </button>
            </span>
          </div>
          <UndoMeter resetKey={toast.id} />
        </div>
      )}
    </div>
  )
}
