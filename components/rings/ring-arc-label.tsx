import { polar } from '@/lib/rings'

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
      <text fill={fill} fontSize={fontSize} fontWeight={550} letterSpacing="0">
        <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
          {text}
        </textPath>
      </text>
    </g>
  )
}

function round(n: number) {
  return Math.round(n * 100) / 100
}
