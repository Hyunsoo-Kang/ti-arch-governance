import { CommentThread } from '@/features/comments/comment-thread'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { AssessmentDetailView, AssessmentHeroActions } from '@/features/compliance/assessment-detail'
import { AssessmentProgressView } from '@/features/compliance/assessment-progress'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { headLead } from '@/features/compliance/head-lead'
import { AdminHeading } from '../../admin/admin-heading'
import { getMe } from '../../me'

/** 평가 상세(006 FR-042): 승인본(없으면 최신). 영업은 결과 화면(FR-041) */
export default async function AssessmentPage({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }, api, me] = await Promise.all([params, serverApi(), getMe()])
  const { data: detail } = await api.GET('/api/v1/compliance/assessments/{code}', {
    params: { path: { code } },
  })
  if (!detail) notFound()
  const version = detail.kind === 'detail' ? detail.version : undefined
  const t = await getTranslations('compliance.detail')
  const lead = headLead(t, detail, version)
  const latestNo = detail.latestVersionNo ?? detail.versions?.at(-1)?.versionNo
  // 보이는 버전(승인본)이 최신이 아니면 최신 버전도 읽는다 — 시정 조치 관련 항목은 최신 판정에서 고른다
  const latest =
    version && latestNo && latestNo !== version.versionNo && detail.permissions?.addAction
      ? (
          await api.GET('/api/v1/compliance/assessments/{code}/versions/{versionNo}', {
            params: { path: { code, versionNo: latestNo } },
          })
        ).data
      : undefined
  return (
    <main>
      <AdminHeading
        eyebrow={`${detail.code}@v${version?.versionNo ?? detail.versionNo}`}
        image={HERO.complianceDetail}
        title={version?.title ?? detail.title}
        lead={lead}
        action={version ? <AssessmentHeroActions detail={detail} versionNo={version.versionNo} /> : null}
      />
      {version ? (
        <AssessmentDetailView
          detail={detail}
          version={version}
          latest={latest}
          meId={me.id}
          primary
          comments={(props) => <CommentThread {...props} />}
        />
      ) : (
        <AssessmentProgressView detail={detail} />
      )}
    </main>
  )
}
