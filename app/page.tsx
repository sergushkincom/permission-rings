import { Suspense } from 'react'
import { PermissionScreen } from '@/components/rings/permission-screen'
import { SharedPermissionScreen } from '@/components/rings/shared-permission-screen'

// Static export: the built page is the default arrangement. A shared link
// (?r=…) is read in the browser and replaces it after load.
export default function Page() {
  return (
    <Suspense fallback={<PermissionScreen key="" share={null} />}>
      <SharedPermissionScreen />
    </Suspense>
  )
}
