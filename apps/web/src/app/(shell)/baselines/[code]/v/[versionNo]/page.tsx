import { redirect } from 'next/navigation'

export default async function BaselineVersionPage({
  params,
}: {
  params: Promise<{ code: string; versionNo: string }>
}) {
  const { code, versionNo } = await params
  redirect(`/baselines/${encodeURIComponent(code)}?v=${encodeURIComponent(versionNo)}`)
}
