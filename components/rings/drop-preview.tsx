'use client'

import type { RingKey } from '@/lib/panel-data'
import { CENTER, FIELD, OUTSIDE_RADIUS, PERSON_RINGS, RING_LABEL, RING_RADIUS, polar } from '@/lib/rings'
import { chipAnchor } from '@/lib/touch-drop'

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

export function DropPreview({ angle, size, kind, ring, valid, name }: DropPreviewProps) {
  const color = valid ? TONE[ring] : 'var(--alert)'
  const band = zone(kind, ring, valid)
  const seatRadius = valid ? band.exact : RING_RADIUS[ring]
  const seat = polar(angle, seatRadius)
  const halo = size + 16
  const labelAt = polar(angle, seatRadius + halo / 2 + 10)
  const chip = chipAnchor(labelAt.x, labelAt.y)
  const growLeft = seat.x < CENTER
  const placeAbove = seat.y < CENTER && chip.y > 40
  const title = valid ? RING_LABEL[ring] : 'Stays outside'

  return (
    <div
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

      <div
        className="drop-label absolute z-20 flex items-center gap-1.5 rounded-md bg-tooltip px-2 py-1 text-white shadow-float"
        style={{
          left: chip.x,
          top: chip.y,
          translate: `${growLeft ? '-100%' : '0'} ${placeAbove ? '-100%' : '0'}`,
        }}
      >
        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full" style={{ background: color }} />
        <span className="text-[11px] leading-4 font-semibold tracking-[0.06em] whitespace-nowrap uppercase">{title}</span>
      </div>
    </div>
  )
}
