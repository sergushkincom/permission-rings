'use client'

import { useSearchParams } from 'next/navigation'
import { LABEL_PARAM, labelVariant } from '@/lib/ring-copy'
import { SHARE_PARAM } from '@/lib/share'
import { PermissionScreen } from './permission-screen'
import { RingCopyProvider } from './ring-copy-context'

/**
 * Reads the shared arrangement and the ring wording variant (?label=b) from
 * the address in the browser. The page is a static file, so the query string
 * never reaches a server.
 */
export function SharedPermissionScreen() {
  const params = useSearchParams()
  const share = params.get(SHARE_PARAM)
  return (
    <RingCopyProvider variant={labelVariant(params.get(LABEL_PARAM))}>
      <PermissionScreen key={share ?? ''} share={share} />
    </RingCopyProvider>
  )
}
