import 'server-only'
import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import { serverApi } from '@/shared/lib/api/server'
import { Button } from '@/shared/ui/button'

/** 평가 상세 + 최신 버전(편집 대상). 상세가 보여 주는 버전은 승인본일 수 있어 최신을 따로 읽는다 */
export async function latestVersion(code: string) {
  const api = await serverApi()
  const { data: detail } = await api.GET('/api/v1/compliance/assessments/{code}', {
    params: { path: { code } },
  })
  if (!detail) return null
  if (detail.kind === 'progress') return { detail, version: undefined }
  const latestNo = detail.latestVersionNo ?? detail.versions?.at(-1)?.versionNo ?? detail.versionNo
  if (detail.version?.versionNo === latestNo) return { detail, version: detail.version }
  const { data: version } = await api.GET('/api/v1/compliance/assessments/{code}/versions/{versionNo}', {
    params: { path: { code, versionNo: latestNo } },
  })
  return { detail, version }
}

export function BackToDetail({ code, label }: { code: string; label: string }) {
  return (
    <Button
      asChild
      variant="outline"
      className="rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20"
    >
      <Link href={`/compliance/${code}`}>
        {label}
        <ArrowUpRight aria-hidden strokeWidth={1.75} className="size-4" />
      </Link>
    </Button>
  )
}
