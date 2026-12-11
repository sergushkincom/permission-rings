'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { ringCopy, type LabelVariant, type RingCopy } from '@/lib/ring-copy'

const RingCopyContext = createContext<RingCopy>(ringCopy('a'))

export function RingCopyProvider({ variant, children }: { variant: LabelVariant; children: ReactNode }) {
  return <RingCopyContext.Provider value={ringCopy(variant)}>{children}</RingCopyContext.Provider>
}

/** The ring wording for this visit: the default, or variant B from `?label=b`. */
export function useRingCopy() {
  return useContext(RingCopyContext)
}
