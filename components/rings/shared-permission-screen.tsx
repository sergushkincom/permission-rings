'use client'

import { useSearchParams } from 'next/navigation'
import { SHARE_PARAM } from '@/lib/share'
import { PermissionScreen } from './permission-screen'

/**
 * Reads the shared arrangement from the address in the browser. The page is a
 * static file, so the query string never reaches a server.
 */
export function SharedPermissionScreen() {
  const share = useSearchParams().get(SHARE_PARAM)
  return <PermissionScreen key={share ?? ''} share={share} />
}
