import { PermissionScreen } from '@/components/rings/permission-screen'
import { RingCopyProvider } from '@/components/rings/ring-copy-context'
import { LABEL_PARAM, labelVariant } from '@/lib/ring-copy'
import { SHARE_PARAM } from '@/lib/share'

type Search = Record<string, string | string[] | undefined>

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams
  const raw = params[SHARE_PARAM]
  const share = typeof raw === 'string' ? raw : null
  return (
    <RingCopyProvider variant={labelVariant(params[LABEL_PARAM])}>
      <PermissionScreen key={share ?? ''} share={share} />
    </RingCopyProvider>
  )
}
