import { CENTER, polar } from '@/lib/rings'

type RingArcLabelProps = {
  id: string
  radius: number
  text: string
  fill: string
  fontSize?: number
}

/**
 * Static letters along a ring. The path runs left-to-right on the lower arc
 * so the words stay upright. No spin: this is a label, not a decoration.
 */
export function RingArcLabel({ id, radius, text, fill, fontSize = 11 }: RingArcLabelProps) {
  const arcPx = Math.max(64, text.length * (fontSize * 0.62))
  const span = Math.min(46, (arcPx / radius) * (180 / Math.PI) + 6)
  const from = 188 + span / 2
  const to = 188 - span / 2
  const start = polar(from, radius)
  const end = polar(to, radius)
  const d = `M ${round(start.x)} ${round(start.y)} A ${radius} ${radius} 0 0 0 ${round(end.x)} ${round(end.y)}`

  return (
    <g>
      <defs>
        <path id={id} d={d} />
      </defs>
      <text fill={fill} fontSize={fontSize} fontWeight={650} letterSpacing="0.06em">
        <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
          {text.toUpperCase()}
        </textPath>
      </text>
    </g>
  )
}

function round(n: number) {
  return Math.round(n * 100) / 100
}

export function DialTicks() {
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const angle = i * 6
    const major = i % 5 === 0
    const inner = polar(angle, major ? 298 : 302)
    const outer = polar(angle, 310)
    return {
      i,
      inner: { x: round(inner.x), y: round(inner.y) },
      outer: { x: round(outer.x), y: round(outer.y) },
      major,
    }
  })

  return (
    <g>
      <circle cx={CENTER} cy={CENTER} r={292} fill="none" stroke="var(--strong)" strokeWidth={1} strokeOpacity={0.7} />
      <circle cx={CENTER} cy={CENTER} r={312} fill="none" stroke="var(--strong)" strokeWidth={1.25} strokeOpacity={0.85} />
      {ticks.map((tick) => (
        <line
          key={tick.i}
          x1={tick.inner.x}
          y1={tick.inner.y}
          x2={tick.outer.x}
          y2={tick.outer.y}
          stroke="var(--muted-foreground)"
          strokeWidth={tick.major ? 1.4 : 0.8}
          strokeOpacity={tick.major ? 0.7 : 0.4}
        />
      ))}
    </g>
  )
}
