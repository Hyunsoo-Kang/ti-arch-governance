'use client'

import type { Schemas } from '@tig/api-client'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ApprovalRail } from './approval-rail'
import { StageDecisionPanel } from './stage-decision-panel'
import { StageReassignDialog, WithdrawRequestButton } from './stage-request-dialog'

type Detail = Schemas['ReviewDetailDto']

/**
 * 리뷰 결재 구역(005 US3): 진행 레일 + (편집자) 단계 결재자 바꾸기·철회 + (결재 차례) 결정 패널.
 * 결재 동작은 결재 중인 최신 버전에 건다.
 */
export function ReviewApproval({ detail }: { detail: Detail }) {
  const t = useTranslations('reviews.rail')
  const router = useRouter()
  const refresh = () => router.refresh()
  const latest = detail.versions?.at(-1)
  const inReview = latest?.status === 'in_review'
  const versionNo = latest?.versionNo ?? detail.versionNo
  const manage = inReview && (detail.permissions?.manageRequest ?? false)
  const current = detail.stages.find((s) => s.decision === 'pending')
  const holders = detail.stages.flatMap((s) => (s.reviewer ? [s.reviewer.id] : []))

  return (
    <div className="flex flex-col gap-5">
      <section
        aria-labelledby="approval-rail-title"
        className="flex flex-col gap-5 rounded-2xl border bg-surface p-5"
      >
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="approval-rail-title" className="text-base font-black text-brand">
            {t('title')}
          </h2>
          {manage ? (
            <span className="ml-auto">
              <WithdrawRequestButton code={detail.code} versionNo={versionNo} onDone={refresh} />
            </span>
          ) : null}
        </div>
        <ApprovalRail
          stages={detail.stages}
          label={t('title')}
          stageAction={
            manage
              ? (stage) =>
                  stage.decision === 'pending' || stage.decision === 'waiting' ? (
                    <StageReassignDialog
                      code={detail.code}
                      versionNo={versionNo}
                      stage={stage}
                      takenIds={holders.filter((id) => id !== stage.reviewer?.id)}
                      onDone={refresh}
                    />
                  ) : null
              : undefined
          }
        />
      </section>

      {inReview && current && detail.permissions?.decide ? (
        <StageDecisionPanel
          key={`${versionNo}:${current.order}`}
          code={detail.code}
          versionNo={versionNo}
          stage={current}
          last={current.order === detail.stageCount}
          openFindings={detail.findingCounts.open}
        />
      ) : null}
    </div>
  )
}
