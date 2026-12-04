import { redirect } from 'next/navigation'
import { routes } from '@/shared/lib/routes'

export default async function BaselineVersionPage({
  params,
}: {
  params: Promise<{ code: string; versionNo: string }>
}) {
  const { code, versionNo } = await params
  redirect(routes.baselines.detail(code, versionNo))
}
