import type { ReactNode } from 'react'
import { SelfSetMark, TemporaryMark } from './state-mark'

type LegendPanelProps = {
  temporary: number
  selfSet: number
}

export function LegendPanel({ temporary, selfSet }: LegendPanelProps) {
  const markers = [
    { key: 'temporary', mark: <TemporaryMark />, label: 'Temporary', count: temporary },
    { key: 'self', mark: <SelfSetMark />, label: 'Set by them', count: selfSet },
  ].filter((m) => m.count > 0)
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-base leading-6 font-semibold text-foreground">Selected person</h2>
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        Select someone on the rings to see their hours, meetings, and when the scheduler may book them.
      </p>
      {markers.length > 0 && (
        <ul className="flex flex-col border-t border-hairline pt-2">
          {markers.map((m) => (
            <Row key={m.key} mark={m.mark} label={m.label} count={m.count} />
          ))}
        </ul>
      )}
    </div>
  )
}

function Row({ mark, label, count }: { mark: ReactNode; label: string; count: number }) {
  return (
    <li className="flex h-7 items-center gap-2 text-[13px] leading-[18px] text-body">
      <span className="flex size-3 items-center justify-center">{mark}</span>
      {label}
      <span className="ml-auto tabular-nums font-medium text-foreground">{count}</span>
    </li>
  )
}
