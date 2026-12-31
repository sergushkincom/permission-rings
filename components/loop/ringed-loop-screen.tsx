'use client'

import { useSearchParams } from 'next/navigation'
import { SHARE_PARAM } from '@/lib/share'
import { LoopScreen } from './loop-screen'

/** The rings travel in the address, like a shared link. Without them the built-in arrangement is used. */
export function RingedLoopScreen() {
  const share = useSearchParams().get(SHARE_PARAM)
  return <LoopScreen key={share ?? ''} share={share} />
}
