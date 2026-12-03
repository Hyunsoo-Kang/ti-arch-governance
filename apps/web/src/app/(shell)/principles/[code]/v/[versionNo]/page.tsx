import { redirect } from 'next/navigation'
import { principleRoutes } from '@/features/principles/principle-routes'

export default async function PrincipleVersionPage({
  params,
}: {
  params: Promise<{ code: string; versionNo: string }>
}) {
  const { code, versionNo } = await params
  redirect(principleRoutes.detail(encodeURIComponent(code), encodeURIComponent(versionNo)))
}
