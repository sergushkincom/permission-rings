'use client'

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { Briefcase, ClipboardCheck, UserPlus } from 'lucide-react'
import type { ContextKey, OutsideKind, RingKey } from '@/lib/panel-data'
import {
  CENTER,
  ENTITIES,
  FIELD,
  OUTSIDE_RINGS,
  PERSON_RINGS,
  RING_LABEL,
  RING_RADIUS,
  entityRadius,
  initials,
  polar,
  tally,
  type Entity,
  type Expiry,
  type Policies,
} from '@/lib/rings'
import { EASE_SETTLE, TIMING, useReducedMotion } from '@/lib/motion'
import { PERSON_DROP, faceHitSlop, heldRing, outsideTarget } from '@/lib/touch-drop'
import { cn } from '@/lib/utils'
import { DropPreview } from './drop-preview'
import { DialTicks, RingArcLabel } from './ring-arc-label'

const TOOLTIP_HEIGHT = 28
const TOOLTIP_INSET = 8
const TOOLTIP_HALF_WIDTH = 130
/** How far past the ring a dropped face travels before settling, in field pixels. */
const LAND_OVERSHOOT = 10

type Point = { x: number; y: number }
type Land = { id: string; from: string; over: string; to: string }

const OUTSIDE_ICON: Record<OutsideKind, typeof UserPlus> = {
  candidates: UserPlus,
  agency: Briefcase,
  vendor: ClipboardCheck,
}

const CIRCLES: { ring: 'any' | 'hours' | 'ask'; color: string; width: number; opacity: number }[] = [
  { ring: 'ask', color: 'var(--alert)', width: 1.5, opacity: 0.28 },
  { ring: 'hours', color: 'var(--strong)', width: 1, opacity: 0.6 },
  { ring: 'any', color: 'var(--settled)', width: 1.5, opacity: 0.32 },
]

const RING_COLOR: Record<RingKey, string> = {
  any: 'var(--settled)',
  hours: 'var(--strong)',
  ask: 'var(--alert)',
  none: 'var(--strong)',
}

const BORDER: Record<RingKey, string> = {
  any: 'border-settled',
  hours: 'border-strong',
  ask: 'border-alert',
  none: 'border-strong',
}

const LABEL_FILL: Record<'any' | 'hours' | 'ask', string> = {
  any: 'var(--settled-deep)',
  hours: 'var(--muted-foreground)',
  ask: 'var(--alert-deep)',
}

const LABEL_RADIUS: Record<'any' | 'hours' | 'ask', number> = {
  any: 148,
  hours: 212,
  ask: 256,
}

type DragState = { id: string; x: number; y: number; ring: RingKey; valid: boolean }
type Tip = { id: string; source: 'mouse' | 'keyboard' | 'touch' }

type RingFieldProps = {
  context: ContextKey
  policies: Policies
  selectedId: string | null
  stagger: boolean
  landed: { ring: RingKey; version: number } | null
  spotlight: string[] | null
  candidateCount: number
  locked: Set<string>
  expiries: Record<string, Expiry>
  onSelect: (id: string | null) => void
  onDrop: (id: string, ring: RingKey) => void
}

const LAND_COLOR: Record<RingKey, string> = {
  any: 'var(--settled)',
  hours: 'var(--muted-foreground)',
  ask: 'var(--alert)',
  none: 'var(--muted-foreground)',
}

export function RingField({
  context,
  policies,
  selectedId,
  stagger,
  landed,
  spotlight,
  candidateCount,
  locked,
  expiries,
  onSelect,
  onDrop,
}: RingFieldProps) {
  const reduced = useReducedMotion()
  const fieldRef = useRef<HTMLDivElement>(null)
  const pressRef = useRef<{
    id: string
    pointerId: number
    x: number
    y: number
    offsetX: number
    offsetY: number
  } | null>(null)
  const draggedRef = useRef(false)
  const dragRef = useRef<DragState | null>(null)
  const frameRef = useRef(0)
  const pointerTypeRef = useRef<string>('mouse')
  const pointedRef = useRef(false)
  const latestRef = useRef({ policies, context, locked, reduced, onDrop })
  const dragHandlersRef = useRef<{
    move: (event: PointerEvent) => void
    up: (event: PointerEvent) => void
    cancel: (event: PointerEvent) => void
  }>({
    move: () => {},
    up: () => {},
    cancel: () => {},
  })
  const [drag, setDrag] = useState<DragState | null>(null)
  const [land, setLand] = useState<Land | null>(null)
  const [tip, setTip] = useState<Tip | null>(null)
  const [scale, setScale] = useState(1)
  const [rejectCount, setRejectCount] = useState(0)

  useLayoutEffect(() => {
    const el = fieldRef.current
    if (!el) return
    const measure = () => {
      const width = el.getBoundingClientRect().width
      const next = width > 0 ? width / FIELD : 1
      setScale((prev) => (Math.abs(prev - next) < 0.01 ? prev : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // The field is scaled with a CSS transform (FitToWidth). Some browsers then
  // ignore touch-action on the face and start a scroll, which cancels the pointer.
  // Blocking touchmove while a finger is down keeps the drag. Window pointer
  // listeners keep the move going if capture fails or the finger leaves the field.
  useEffect(() => {
    const stopScroll = (event: TouchEvent) => {
      if (pressRef.current) event.preventDefault()
    }
    const onMove = (event: PointerEvent) => {
      const press = pressRef.current
      if (!press || event.pointerId !== press.pointerId) return
      const entity = ENTITIES.find((item) => item.id === press.id)
      if (!entity) return
      dragHandlersRef.current.move(event)
    }
    const onUp = (event: PointerEvent) => {
      dragHandlersRef.current.up(event)
    }
    const onCancel = (event: PointerEvent) => {
      dragHandlersRef.current.cancel(event)
    }
    document.addEventListener('touchmove', stopScroll, { passive: false })
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    return () => {
      document.removeEventListener('touchmove', stopScroll)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      if (frameRef.current) cancelAnimationFrame(frameRef.current)
    }
  }, [])

  useEffect(() => {
    if (!land) return
    const id = land.id
    const timeout = window.setTimeout(() => {
      setLand((current) => (current?.id === id ? null : current))
    }, TIMING.land + 50)
    return () => window.clearTimeout(timeout)
  }, [land])

  function toField(e: { clientX: number; clientY: number }) {
    const rect = fieldRef.current?.getBoundingClientRect()
    if (!rect) return { x: CENTER, y: CENTER }
    const scale = rect.width / FIELD
    return { x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale }
  }

  function publishDrag(next: DragState | null) {
    dragRef.current = next
    if (frameRef.current) return
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0
      setDrag(dragRef.current)
    })
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLButtonElement>, entity: Entity) {
    if (!e.isPrimary || e.button !== 0 || locked.has(entity.id)) return
    pointerTypeRef.current = e.pointerType
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Some phones refuse capture. Window listeners still follow the finger.
    }
    const pointer = toField(e)
    const origin = polar(entity.angle, entityRadius(entity, policies[entity.id][context]))
    pressRef.current = {
      id: entity.id,
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      offsetX: pointer.x - origin.x,
      offsetY: pointer.y - origin.y,
    }
    draggedRef.current = false
  }

  function moveFace(e: { clientX: number; clientY: number }, entity: Entity) {
    const press = pressRef.current
    if (!press || press.id !== entity.id) return
    if (!draggedRef.current && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 8) return
    if (!draggedRef.current) {
      setLand((current) => (current?.id === entity.id ? null : current))
      setTip(null)
    }
    draggedRef.current = true
    const pointer = toField(e)
    const point = { x: pointer.x - press.offsetX, y: pointer.y - press.offsetY }
    const distance = Math.hypot(point.x - CENTER, point.y - CENTER)
    const previous = dragRef.current?.id === entity.id ? dragRef.current.ring : null
    const next: DragState =
      entity.kind === 'person'
        ? { id: entity.id, ...point, ring: heldRing(distance, previous, PERSON_DROP), valid: true }
        : { id: entity.id, ...point, ...outsideTarget(distance, previous) }
    // Paint this frame. The first sample is committed with the tooltip clear so
    // the face does not snap home; later samples share one animation frame.
    const face = fieldRef.current?.querySelector<HTMLElement>(`button[data-entity="${entity.id}"]`)
    if (face) face.style.translate = `${point.x - entity.size / 2}px ${point.y - entity.size / 2}px`
    if (!dragRef.current) {
      dragRef.current = next
      setDrag(next)
      return
    }
    publishDrag(next)
  }

  function finishDrag(entity: Entity) {
    const current = dragRef.current
    pressRef.current = null
    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = 0
    }
    dragRef.current = null
    setDrag(null)
    if (!current || current.id !== entity.id) return
    if (current.valid) latestRef.current.onDrop(entity.id, current.ring)
    else setRejectCount((n) => n + 1)
    if (!draggedRef.current || latestRef.current.reduced) return

    const originRing = latestRef.current.policies[entity.id][latestRef.current.context]
    const nextRing = current.valid ? current.ring : originRing
    const origin = polar(entity.angle, entityRadius(entity, originRing))
    const target = polar(entity.angle, entityRadius(entity, nextRing))
    const from = { x: current.x, y: current.y }
    const next = landingSpring(entity.id, entity.size, origin, from, target)
    if (next) setLand(next)
  }

  function handleCancel() {
    pressRef.current = null
    draggedRef.current = false
    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = 0
    }
    dragRef.current = null
    setDrag(null)
  }

  useEffect(() => {
    latestRef.current = { policies, context, locked, reduced, onDrop }
    dragHandlersRef.current = {
      move: (event) => {
        const press = pressRef.current
        if (!press || event.pointerId !== press.pointerId) return
        const entity = ENTITIES.find((item) => item.id === press.id)
        if (!entity) return
        moveFace(event, entity)
      },
      up: (event) => {
        const press = pressRef.current
        if (!press || event.pointerId !== press.pointerId) return
        const entity = ENTITIES.find((item) => item.id === press.id)
        if (!entity) return
        finishDrag(entity)
        pointedRef.current = false
      },
      cancel: (event) => {
        const press = pressRef.current
        if (!press || event.pointerId !== press.pointerId) return
        handleCancel()
        pointedRef.current = false
      },
    }
  })

  function handleKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, entity: Entity) {
    if (event.key === 'Escape') {
      event.preventDefault()
      setTip((current) => (current?.id === entity.id ? null : current))
      onSelect(null)
      return
    }
    if (locked.has(entity.id)) return
    const options = entity.kind === 'person' ? PERSON_RINGS : OUTSIDE_RINGS
    const index = options.indexOf(policies[entity.id][context])
    if (index < 0) return
    let next = index
    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = Math.max(0, index - 1)
    else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = Math.min(options.length - 1, index + 1)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = options.length - 1
    else return
    event.preventDefault()
    if (next !== index) onDrop(entity.id, options[next])
  }

  function handleClick(id: string) {
    if (draggedRef.current) {
      draggedRef.current = false
      return
    }
    onSelect(selectedId === id ? null : id)
  }

  const draggedEntity = drag ? ENTITIES.find((e) => e.id === drag.id) : undefined
  const highlightRing = drag && (draggedEntity?.kind === 'person' || !drag.valid) ? drag.ring : null
  const counts = tally(policies, context)

  const hovered = tip && !drag ? ENTITIES.find((e) => e.id === tip.id) : undefined
  const hoveredPos = hovered ? polar(hovered.angle, entityRadius(hovered, policies[hovered.id][context])) : null
  const tooltipBelow = !!hovered && !!hoveredPos && hoveredPos.y - hovered.size / 2 - 10 - TOOLTIP_HEIGHT < TOOLTIP_INSET
  const tooltipAlign: 'start' | 'center' | 'end' = !hoveredPos
    ? 'center'
    : hoveredPos.x < TOOLTIP_HALF_WIDTH
      ? 'start'
      : hoveredPos.x > FIELD - TOOLTIP_HALF_WIDTH
        ? 'end'
        : 'center'

  return (
    <div
      ref={fieldRef}
      className="relative shrink-0 select-none touch-none"
      style={{ width: FIELD, height: FIELD }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return
        onSelect(null)
        setTip(null)
      }}
    >
      <svg
        width={FIELD}
        height={FIELD}
        viewBox={`0 0 ${FIELD} ${FIELD}`}
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
      >
        <circle cx={CENTER} cy={CENTER} r={286} fill="var(--card)" />
        <DialTicks />
        {CIRCLES.map(({ ring, color, width, opacity }) => {
          const highlighted = highlightRing === ring
          return (
            <circle
              key={ring === 'ask' ? `ask-${rejectCount}` : ring}
              cx={CENTER}
              cy={CENTER}
              r={RING_RADIUS[ring]}
              fill="none"
              stroke={highlighted && !drag?.valid ? 'var(--alert)' : color}
              strokeWidth={highlighted ? 3 : width}
              strokeOpacity={highlighted ? 1 : opacity}
              className={cn(
                'transition-[stroke-width,stroke-opacity] duration-150',
                ring === 'ask' && rejectCount > 0 && 'anim-ring-alert',
              )}
            />
          )
        })}
        {landed && landed.ring !== 'none' && (
          <circle
            key={landed.version}
            cx={CENTER}
            cy={CENTER}
            r={RING_RADIUS[landed.ring]}
            fill="none"
            stroke={LAND_COLOR[landed.ring]}
            strokeWidth={2.5}
            opacity={0}
            className="anim-ring-land"
            style={{ animationDuration: `${TIMING.ringFlash}ms` }}
          />
        )}
        <RingArcLabel
          id="ring-label-any"
          radius={LABEL_RADIUS.any}
          text={`${RING_LABEL.any} · ${counts.anyCount}`}
          fill={LABEL_FILL.any}
          fontSize={10}
        />
        <RingArcLabel
          id="ring-label-hours"
          radius={LABEL_RADIUS.hours}
          text={`${RING_LABEL.hours} · ${counts.hoursCount}`}
          fill={LABEL_FILL.hours}
          fontSize={10}
        />
        <RingArcLabel
          id="ring-label-ask"
          radius={LABEL_RADIUS.ask}
          text={`${RING_LABEL.ask} · ${counts.askCount}`}
          fill={LABEL_FILL.ask}
          fontSize={10}
        />
      </svg>

      <ul className="sr-only">
        <li>{`${RING_LABEL.any}, ${counts.anyCount}`}</li>
        <li>{`${RING_LABEL.hours}, ${counts.hoursCount}`}</li>
        <li>{`${RING_LABEL.ask}, ${counts.askCount}`}</li>
      </ul>

      <span
        className="pointer-events-none absolute -translate-x-1/2 whitespace-nowrap text-[11px] leading-4 tracking-[0.08em] text-muted-foreground uppercase"
        style={{ left: CENTER, top: CENTER + 268 }}
      >
        Outside the company
      </span>

      <p id="ring-key-hint" className="sr-only">
        Arrow up or left moves inward. Arrow down or right moves outward. Home and End jump to the innermost or
        outermost ring. Someone who set their own ring stays put.
      </p>

      {drag && draggedEntity && (
        <>
          <DropPreview
            angle={draggedEntity.angle}
            size={draggedEntity.size}
            kind={draggedEntity.kind}
            ring={drag.ring}
            valid={drag.valid}
            name={draggedEntity.kind === 'person' ? draggedEntity.person.name : draggedEntity.party.name}
          />
          <p className="sr-only" aria-live="polite">
            {draggedEntity.kind === 'person' ? draggedEntity.person.name : draggedEntity.party.name}{' '}
            {drag.valid ? `drops on ${RING_LABEL[drag.ring]}` : 'stays outside'}
          </p>
        </>
      )}

      <img
        src="/faces/denys.webp"
        alt="You, hiring manager"
        draggable={false}
        className="pointer-events-none absolute size-16 -translate-x-1/2 -translate-y-1/2 rounded-full object-cover ring-2 ring-card"
        style={{ left: CENTER, top: CENTER }}
      />

      {ENTITIES.map((entity, index) => {
        const ring = policies[entity.id][context]
        const target = polar(entity.angle, entityRadius(entity, ring))
        const isDragging = drag?.id === entity.id
        const pos = isDragging ? { x: drag.x, y: drag.y } : target
        const selected = selectedId === entity.id
        const isCandidates = entity.kind === 'outside' && entity.party.kind === 'candidates'
        const lit = spotlight?.includes(entity.id) ?? false
        const dimmed = spotlight !== null && !lit
        const scaled = isDragging || (tip?.id === entity.id && !drag)
        const selfSet = locked.has(entity.id)
        const borderRing = isDragging && drag.valid ? drag.ring : ring
        const hit = selfSet ? 0 : faceHitSlop(entity.size, scale)
        const expiry = expiries[entity.id]
        const landing = stagger || reduced ? null : land?.id === entity.id ? land : null
        const label =
          entity.kind === 'person'
            ? [
                entity.person.name,
                `${entity.person.interviewHoursPerWeek} h a week`,
                RING_LABEL[ring],
                selfSet ? 'set by them' : null,
                expiry?.label ?? null,
              ]
                .filter(Boolean)
                .join(', ')
            : `${entity.party.name}, ${RING_LABEL[ring]}${isCandidates ? `, ${candidateCount} waiting` : ''}`

        return (
          <button
            key={entity.id}
            type="button"
            data-avatar
            data-entity={entity.id}
            data-ring={ring}
            aria-label={label}
            aria-pressed={selected}
            aria-keyshortcuts={selfSet ? undefined : 'ArrowUp ArrowDown ArrowLeft ArrowRight Home End'}
            aria-describedby={tip?.id === entity.id && !drag ? `tip-${entity.id} ring-key-hint` : 'ring-key-hint'}
            onPointerDown={(e) => {
              pointedRef.current = true
              pointerTypeRef.current = e.pointerType
              handlePointerDown(e, entity)
            }}
            onPointerMove={(e) => moveFace(e, entity)}
            onPointerUp={(e) => {
              const press = pressRef.current
              if (!press || press.pointerId !== e.pointerId) return
              finishDrag(entity)
              pointedRef.current = false
            }}
            onPointerCancel={(e) => {
              const press = pressRef.current
              if (!press || press.pointerId !== e.pointerId) return
              handleCancel()
              pointedRef.current = false
            }}
            onPointerEnter={(e) => {
              if (dragRef.current || e.pointerType !== 'mouse') return
              setTip({ id: entity.id, source: 'mouse' })
            }}
            onPointerLeave={(e) => {
              if (e.pointerType !== 'mouse') return
              setTip((current) => (current?.source === 'mouse' && current.id === entity.id ? null : current))
            }}
            onFocus={() => {
              if (pointedRef.current) return
              setTip({ id: entity.id, source: 'keyboard' })
            }}
            onBlur={() => setTip((current) => (current?.id === entity.id && current.source !== 'mouse' ? null : current))}
            onKeyDown={(e) => handleKeyDown(e, entity)}
            onClick={() => {
              const moved = draggedRef.current
              handleClick(entity.id)
              if (!moved && pointerTypeRef.current !== 'mouse') setTip({ id: entity.id, source: 'touch' })
            }}
            onAnimationEnd={(event) => {
              if (event.animationName !== 'face-land' || event.target !== event.currentTarget) return
              setLand((current) => (current?.id === entity.id ? null : current))
            }}
            className={cn(
              'absolute left-0 top-0 flex items-center justify-center rounded-full font-semibold outline-none',
              'focus-visible:outline-2 focus-visible:outline-offset-[6px] focus-visible:outline-settled',
              selfSet ? 'cursor-pointer touch-manipulation' : 'cursor-grab touch-none active:cursor-grabbing',
              entity.kind === 'person'
                ? 'bg-card text-chip-foreground'
                : cn(
                    'border-2',
                    BORDER[borderRing],
                    borderRing === 'ask' ? 'bg-alert-soft text-alert' : 'bg-chip text-muted-foreground',
                  ),
              selected && !isCandidates && 'outline-2 outline-offset-[6px] outline-settled',
              selected && isCandidates && 'outline-2 outline-offset-2 outline-alert',
              lit && 'outline-2 outline-offset-2 outline-settled',
              landing && 'anim-face-land',
              isDragging ? 'z-30 shadow-float' : landing ? 'z-30' : tip?.id === entity.id || lit ? 'z-20' : 'z-10',
            )}
            style={{
              ...faceStyle(entity.size, pos, scaled, dimmed, isDragging, landing, stagger, index),
              touchAction: selfSet ? 'manipulation' : 'none',
              ['--hit-slop' as string]: `${hit}px`,
            }}
          >
            {entity.kind === 'person' ? (
              <>
                <span
                  className={cn(
                    'pointer-events-none absolute flex items-center justify-center overflow-hidden rounded-full bg-avatar-1',
                    selfSet ? 'inset-[4px]' : 'inset-0',
                  )}
                >
                  <span aria-hidden="true">{initials(entity.person.name)}</span>
                  <img
                    src={`/faces/${entity.id}.webp`}
                    alt=""
                    draggable={false}
                    className="absolute inset-0 size-full object-cover"
                  />
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none absolute inset-0 rounded-full border-2 transition-colors',
                    isDragging ? 'duration-150' : 'duration-300',
                    BORDER[borderRing],
                  )}
                />
                {expiry && <TemporaryArc size={entity.size} color={RING_COLOR[ring]} />}
              </>
            ) : (
              <OutsideIcon kind={entity.party.kind} />
            )}
            {isCandidates && candidateCount > 0 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-alert text-[10px] leading-none font-semibold tabular-nums text-white"
              >
                {candidateCount}
              </span>
            )}
          </button>
        )
      })}

      {hovered && hoveredPos && (
        <div
          key={hovered.id}
          id={`tip-${hovered.id}`}
          role="tooltip"
          className={cn(
            'anim-tooltip pointer-events-none absolute z-40 rounded-[6px] bg-tooltip px-2 py-1.5 text-xs text-white tabular-nums shadow-float',
            tooltipBelow ? 'translate-y-0' : '-translate-y-full',
            tooltipAlign === 'center' && '-translate-x-1/2',
            tooltipAlign === 'end' && '-translate-x-full',
          )}
          style={{
            left:
              tooltipAlign === 'start'
                ? Math.max(TOOLTIP_INSET, hoveredPos.x - hovered.size / 2)
                : tooltipAlign === 'end'
                  ? Math.min(FIELD - TOOLTIP_INSET, hoveredPos.x + hovered.size / 2)
                  : hoveredPos.x,
            top: tooltipBelow ? hoveredPos.y + hovered.size / 2 + 10 : hoveredPos.y - hovered.size / 2 - 10,
          }}
        >
          <span className="block whitespace-nowrap">
            {hovered.kind === 'person'
              ? `${hovered.person.name}, ${hovered.person.interviewHoursPerWeek} h a week${
                  expiries[hovered.id] ? `, ${expiries[hovered.id].label}` : ''
                }`
              : hovered.party.name}
          </span>
          {tip?.source === 'keyboard' && !locked.has(hovered.id) && (
            <span className="mt-0.5 block whitespace-nowrap text-[11px] leading-4 text-white/70">
              Arrow up moves inward, arrow down moves outward
            </span>
          )}
        </div>
      )}
    </div>
  )
}

function faceStyle(
  size: number,
  pos: Point,
  scaled: boolean,
  dimmed: boolean,
  isDragging: boolean,
  landing: Land | null,
  stagger: boolean,
  index: number,
): CSSProperties {
  const translate = `${pos.x - size / 2}px ${pos.y - size / 2}px`
  const transition = isDragging
    ? 'scale 120ms ease-out'
    : landing
      ? 'scale 120ms ease-out, opacity 150ms ease-out'
      : [
          stagger
            ? `translate ${TIMING.travel}ms ${EASE_SETTLE} ${index * TIMING.travelStagger}ms`
            : `translate ${TIMING.settle}ms ${EASE_SETTLE} ${TIMING.settleDelay}ms`,
          'scale 120ms ease-out',
          'opacity 150ms ease-out',
        ].join(', ')

  return {
    width: size,
    height: size,
    fontSize: Math.max(10, Math.round(size * 0.3)),
    translate,
    scale: scaled ? '1.08' : '1',
    opacity: dimmed ? 0.4 : 1,
    transition,
    ...(landing
      ? ({
          animationDuration: `${TIMING.land}ms`,
          '--land-from': landing.from,
          '--land-over': landing.over,
          '--land-to': landing.to,
        } as CSSProperties)
      : {}),
  }
}

/** Past the resting point, along the direction the face was moved. */
function landingSpring(id: string, size: number, origin: Point, from: Point, target: Point): Land | null {
  const travel = { x: target.x - origin.x, y: target.y - origin.y }
  const travelDist = Math.hypot(travel.x, travel.y)
  const release = { x: target.x - from.x, y: target.y - from.y }
  const releaseDist = Math.hypot(release.x, release.y)
  let dirx = 0
  let diry = 0
  if (travelDist > 0.5) {
    dirx = travel.x / travelDist
    diry = travel.y / travelDist
  } else if (releaseDist > 0.5) {
    dirx = release.x / releaseDist
    diry = release.y / releaseDist
  } else {
    return null
  }
  const over = { x: target.x + dirx * LAND_OVERSHOOT, y: target.y + diry * LAND_OVERSHOOT }
  const toPx = (point: Point) => `${point.x - size / 2}px ${point.y - size / 2}px`
  return { id, from: toPx(from), over: toPx(over), to: toPx(target) }
}

function TemporaryArc({ size, color }: { size: number; color: string }) {
  const pad = 7
  const box = size + pad * 2
  const c = box / 2
  const r = size / 2 + 4
  const d = r * Math.SQRT1_2
  return (
    <svg
      aria-hidden="true"
      width={box}
      height={box}
      viewBox={`0 0 ${box} ${box}`}
      className="pointer-events-none absolute overflow-visible"
      style={{ left: -pad, top: -pad }}
    >
      <path
        d={`M ${c - d} ${c - d} A ${r} ${r} 0 0 1 ${c + d} ${c - d}`}
        fill="none"
        stroke={color === 'var(--strong)' ? 'var(--muted-foreground)' : color}
        strokeWidth={1.5}
        strokeDasharray="3 2.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

function OutsideIcon({ kind }: { kind: OutsideKind }) {
  const Icon = OUTSIDE_ICON[kind]
  return <Icon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
}
