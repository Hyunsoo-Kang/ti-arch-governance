import { PrintLayout } from '@/features/principles/print-layout'
import { serverApi } from '@/shared/lib/api/server'

export default async function PrinciplePrintPage({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }, { data: divisions }] = await Promise.all([
    params,
    (await serverApi()).GET('/api/v1/divisions'),
  ])
  return (
    <PrintLayout
      code={code}
      divisionNames={Object.fromEntries((divisions ?? []).map((d) => [d.code, d.name]))}
    />
  )
}
