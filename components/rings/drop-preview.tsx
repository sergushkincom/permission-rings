'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import type { RingKey } from '@/lib/panel-data'
import { CENTER, FIELD, OUTSIDE_RADIUS, PERSON_RINGS, RING_RADIUS, polar } from '@/lib/rings'
import { chipAnchor, chipNeedsHubSide, chipViewportShift } from '@/lib/touch-drop'
import { useRingCopy } from './ring-copy-context'

type Kind = 'person' | 'outside'

type DropPreviewProps = {
  angle: number
  size: number
  kind: Kind
  ring: RingKey
  valid: boolean
  name: string
}

const TONE: Record<RingKey, string> = {
  any: 'var(--settled)',
  hours: 'var(--foreground)',
  ask: 'var(--alert)',
  none: 'var(--muted-foreground)',
}

function exactRadius(kind: Kind, ring: RingKey) {
  if (kind === 'outside' && ring === 'ask') return OUTSIDE_RADIUS.ask
  if (kind === 'outside' && ring === 'none') return OUTSIDE_RADIUS.none
  return RING_RADIUS[ring]
}

/** Inner and outer edges of the area that still drops on this ring. */
function zone(kind: Kind, ring: RingKey, valid: boolean) {
  const exact = !valid ? RING_RADIUS[ring] : exactRadius(kind, ring)
  if (!valid || kind === 'outside') {
    return { inner: Math.max(36, exact - 22), outer: Math.min(CENTER - 8, exact + 22), exact }
  }
  const index = PERSON_RINGS.indexOf(ring)
  if (index < 0) return { inner: exact - 22, outer: exact + 22, exact }
  const inner = index === 0 ? RING_RADIUS.any - 32 : (RING_RADIUS[PERSON_RINGS[index - 1]] + RING_RADIUS[ring]) / 2
  const outer =
    index === PERSON_RINGS.length - 1
      ? RING_RADIUS.ask + 32
      : (RING_RADIUS[ring] + RING_RADIUS[PERSON_RINGS[index + 1]]) / 2
  return { inner: Math.max(48, inner), outer: Math.min(CENTER - 6, outer), exact }
}

const VIEWPORT_MARGIN = 8

type Fit = { key: string; hub: boolean; x: number; y: number }

function labelShift(flip: boolean, px: number) {
  const base = flip ? '-100%' : '0px'
  if (px === 0) return base
  return `calc(${base} ${px > 0 ? '+' : '-'} ${Math.abs(px)}px)`
}

export function DropPreview({ angle, size, kind, ring, valid, name }: DropPreviewProps) {
  const copy = useRingCopy()
  const color = valid ? TONE[ring] : 'var(--alert)'
  const band = zone(kind, ring, valid)
  const seatRadius = valid ? band.exact : RING_RADIUS[ring]
  const seat = polar(angle, seatRadius)
  const halo = size + 16
  const outerAt = polar(angle, seatRadius + halo / 2 + 10)
  const innerAt = polar(angle, Math.max(36, seatRadius - halo / 2 - 10))
  const title = valid ? copy.label[ring] : 'Stays outside'
  const placeKey = `${outerAt.x}:${outerAt.y}:${title}`
  // Until the viewport is measured, keep a label that would cross the field edge on the hub side of the seat.
  const fallbackHub = chipAnchor(outerAt.x, outerAt.y).align !== 'center'
  const [fit, setFit] = useState<Fit | null>(null)
  const measured = fit?.key === placeKey ? fit : null
  const hub = measured ? measured.hub : fallbackHub
  const nudgeX = measured?.x ?? 0
  const nudgeY = measured?.y ?? 0
  const at = hub ? innerAt : outerAt
  const chip = chipAnchor(at.x, at.y)
  const growLeft = hub ? seat.x >= CENTER : seat.x < CENTER
  const placeAbove = seat.y < CENTER && chip.y > 40
  const rootRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLDivElement>(null)
  const outerX = outerAt.x
  const outerY = outerAt.y
  const innerX = innerAt.x
  const innerY = innerAt.y
  const seatX = seat.x
  const seatY = seat.y

  useLayoutEffect(() => {
    let cancelled = false

    const apply = () => {
      if (cancelled) return
      const current = labelRef.current
      const field = rootRef.current
      if (!current || !field) return
      const width = current.offsetWidth
      const height = current.offsetHeight
      const fieldRect = field.getBoundingClientRect()
      const scale = field.offsetWidth > 0 ? fieldRect.width / field.offsetWidth : 1
      if (!(scale > 0) || width === 0 || height === 0) return

      const boxFor = (towardHub: boolean) => {
        const anchored = chipAnchor(towardHub ? innerX : outerX, towardHub ? innerY : outerY)
        const grow = towardHub ? seatX >= CENTER : seatX < CENTER
        const above = seatY < CENTER && anchored.y > 40
        const left = fieldRect.left + (anchored.x + (grow ? -width : 0)) * scale
        const top = fieldRect.top + (anchored.y + (above ? -height : 0)) * scale
        return { left, top, right: left + width * scale, bottom: top + height * scale }
      }

      const screenSeatX = fieldRect.left + seatX * scale
      const screenSeatY = fieldRect.top + seatY * scale
      const seatOnScreen =
        screenSeatX > 0 && screenSeatX < window.innerWidth && screenSeatY > 0 && screenSeatY < window.innerHeight
      const outward = boxFor(false)
      const towardHub =
        seatOnScreen && chipNeedsHubSide(outward.left, outward.right, window.innerWidth, VIEWPORT_MARGIN)
      const box = towardHub ? boxFor(true) : outward
      const shift = seatOnScreen
        ? chipViewportShift(box, { width: window.innerWidth, height: window.innerHeight }, VIEWPORT_MARGIN)
        : { x: 0, y: 0 }
      const next = {
        key: placeKey,
        hub: towardHub,
        x: shift.x === 0 ? 0 : shift.x > 0 ? Math.ceil(shift.x / scale) : Math.floor(shift.x / scale),
        y: shift.y === 0 ? 0 : shift.y > 0 ? Math.ceil(shift.y / scale) : Math.floor(shift.y / scale),
      }
      setFit((prev) => (prev && prev.key === next.key && prev.hub === next.hub && prev.x === next.x && prev.y === next.y ? prev : next))
    }

    apply()
    window.addEventListener('resize', apply)
    void document.fonts?.ready.then(apply)
    return () => {
      cancelled = true
      window.removeEventListener('resize', apply)
    }
  }, [innerX, innerY, outerX, outerY, placeKey, seatX, seatY])

  return (
    <>
      <div
        ref={rootRef}
        className="pointer-events-none absolute inset-0 z-20"
        data-drop-preview
        data-drop-ring={ring}
        data-drop-valid={valid ? 'true' : 'false'}
        data-drop-name={name}
        aria-hidden="true"
      >
      <svg width={FIELD} height={FIELD} viewBox={`0 0 ${FIELD} ${FIELD}`} className="absolute inset-0 overflow-visible">
        {/* Hairlines mark the generous hit area. The solid line is where the face lands. */}
        <circle cx={CENTER} cy={CENTER} r={band.inner} fill="none" stroke={color} strokeWidth={1} strokeOpacity={0.35} className="drop-band" />
        <circle cx={CENTER} cy={CENTER} r={band.outer} fill="none" stroke={color} strokeWidth={1} strokeOpacity={0.35} className="drop-band" />
        {valid && (
          <circle
            cx={CENTER}
            cy={CENTER}
            r={band.exact}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeOpacity={0.95}
            className="drop-band"
          />
        )}
      </svg>

      {valid && (
        <div
          className="drop-seat absolute top-0 left-0"
          style={{
            width: halo,
            height: halo,
            translate: `${seat.x - halo / 2}px ${seat.y - halo / 2}px`,
            rotate: `${angle}deg`,
          }}
        >
          <span
            className="absolute inset-0 rounded-full border-2 border-dashed"
            style={{ borderColor: color }}
          />
          {/* Outer jaw. The seat is rotated so this sits away from the hub. */}
          <span
            className="absolute top-0 left-1/2 h-[3px] w-3/5 -translate-x-1/2 -translate-y-1.5 rounded-full"
            style={{ background: color }}
          />
        </div>
      )}

      </div>
      <div
        key={hub ? 'hub' : 'out'}
        ref={labelRef}
        data-drop-label
        data-drop-side={hub ? 'hub' : 'out'}
        aria-hidden="true"
        className="drop-label pointer-events-none absolute z-40 flex items-center gap-1.5 rounded-md bg-tooltip px-2 py-1 text-white shadow-float"
        style={{
          left: chip.x,
          top: chip.y,
          translate: `${labelShift(growLeft, nudgeX)} ${labelShift(placeAbove, nudgeY)}`,
        }}
      >
        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full" style={{ background: color }} />
        <span className="text-[11px] leading-4 font-semibold tracking-[0.06em] whitespace-nowrap uppercase">{title}</span>
      </div>
    </>
  )
}
