import { getTranslations } from 'next-intl/server'
import { CommentThread } from '@/features/comments/comment-thread'
import { notFound, redirect } from 'next/navigation'
import { AssessmentDetailView, AssessmentHeroActions } from '@/features/compliance/assessment-detail'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { headLead } from '@/features/compliance/head-lead'
import { AdminHeading } from '../../../../admin/admin-heading'
import { getMe } from '../../../../me'

/** 평가 버전 주소(006 FR-042·FR-045): `CMP-…@vN` 인용이 가리키는 그 버전 */
export default async function AssessmentVersionPage({
  params,
}: {
  params: Promise<{ code: string; versionNo: string }>
}) {
  const [{ code, versionNo: raw }, api, me] = await Promise.all([params, serverApi(), getMe()])
  const versionNo = Number(raw)
  if (!Number.isInteger(versionNo) || versionNo < 1) notFound()
  const { data: detail } = await api.GET('/api/v1/compliance/assessments/{code}', {
    params: { path: { code } },
  })
  if (!detail) notFound()
  if (detail.kind === 'progress') redirect(`/compliance/${code}`)
  const { data: version } = await api.GET('/api/v1/compliance/assessments/{code}/versions/{versionNo}', {
    params: { path: { code, versionNo } },
  })
  if (!version) notFound()
  const t = await getTranslations('compliance.detail')
  return (
    <main>
      <AdminHeading
        eyebrow={`${code}@v${versionNo}`}
        image={HERO.complianceDetail}
        title={version.title}
        lead={headLead(t, detail, version)}
        action={<AssessmentHeroActions detail={detail} versionNo={versionNo} />}
      />
      <AssessmentDetailView
        detail={detail}
        version={version}
        meId={me.id}
        primary={false}
        comments={(props) => <CommentThread {...props} />}
      />
    </main>
  )
}
