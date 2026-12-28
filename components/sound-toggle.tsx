'use client'

import { Volume2, VolumeX } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { playQuietSound, readSoundEnabled, subscribeSound, unlockSound, writeSoundEnabled } from '@/lib/quiet-sound'
import { cn } from '@/lib/utils'

const noopSubscribe = () => () => {}

export function SoundToggle({ className }: { className?: string }) {
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  )
  const enabled = useSyncExternalStore(subscribeSound, readSoundEnabled, () => false)
  const on = mounted && enabled
  const label = on ? 'Sound on' : 'Sound off'
  const Icon = on ? Volume2 : VolumeX

  return (
    <button
      type="button"
      data-sound-toggle=""
      aria-pressed={on}
      aria-label={label}
      onClick={() => {
        const next = !readSoundEnabled()
        writeSoundEnabled(next)
        if (next) {
          unlockSound()
          playQuietSound('drop')
        }
      }}
      className={cn(
        'group relative grid size-[26px] pointer-coarse:size-8 place-items-center rounded-lg text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-settled',
        on && 'text-foreground',
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-full right-0 z-20 mt-2 rounded-md bg-tooltip px-2 py-1 text-xs leading-4 whitespace-nowrap text-white opacity-0 shadow-float transition-opacity delay-0 group-hover:opacity-100 group-hover:delay-300 group-focus-visible:opacity-100"
      >
        {label}
      </span>
    </button>
  )
}
