import { redirect } from 'next/navigation'

export default async function PrincipleVersionPage({
  params,
}: {
  params: Promise<{ code: string; versionNo: string }>
}) {
  const { code, versionNo } = await params
  redirect(`/principles/${encodeURIComponent(code)}?v=${encodeURIComponent(versionNo)}`)
}
