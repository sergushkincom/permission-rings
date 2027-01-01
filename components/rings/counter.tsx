import type { RingKey } from '@/lib/panel-data'
import { RollingNumber } from './rolling-number'
import { StateMark } from './state-mark'

type CounterProps = {
  ring: RingKey
  label: string
  value: number
  caption: string
  delay: number
}

const FIGURE = /(\d+(?:\.\d+)?(?:\s?(?:h|days?|min)\b)?)/

export function StatCaption({ text }: { text: string }) {
  return (
    <>
      {text.split(FIGURE).map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className="font-medium text-secondary-foreground">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  )
}

export function Counter({ ring, label, value, caption, delay }: CounterProps) {
  return (
    <div className="flex min-w-0 items-baseline gap-2 sm:flex-col sm:items-stretch sm:gap-0.5">
      <dt className="flex items-center gap-1.5 whitespace-nowrap text-[11px] leading-4 font-medium text-secondary-foreground">
        <StateMark ring={ring} />
        {label}
      </dt>
      <dd className="text-lg leading-6 font-semibold tabular-nums text-foreground sm:text-xl sm:leading-7">
        <RollingNumber value={value} delay={delay} />
      </dd>
      <dd className="hidden text-[11px] leading-4 font-normal tabular-nums text-muted-foreground sm:block">
        <StatCaption text={caption} />
      </dd>
    </div>
  )
}
