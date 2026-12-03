import type { Schemas } from '@tig/api-client'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatKstDate, formatKstDateTime } from '@/shared/lib/datetime'
import { UserRef } from '@/shared/ui/user-ref'
import { ReassignButton } from './assessment-actions'

export async function MetaPanel({
  detail,
  version,
}: {
  detail: Schemas['AssessmentDetailDto']
  version: Schemas['AssessmentVersionDto']
}) {
  const t = await getTranslations('compliance.detail')
  const p = detail.permissions
  const selfState = version.selfCheck
  return (
    <section
      aria-labelledby="cmp-meta-title"
      className="flex flex-col gap-2 rounded-2xl border bg-surface p-5 text-sm"
    >
      <h2 id="cmp-meta-title" className="sr-only">
        {t('meta')}
      </h2>
      <MetaRow label={t('system')}>
        {detail.system.name}
        {detail.system.originalName ? (
          <span className="ml-1 text-xs font-medium text-muted">({detail.system.originalName})</span>
        ) : null}
      </MetaRow>
      <MetaRow label={t('division')}>{detail.system.division}</MetaRow>
      <MetaRow label={t('campaign')}>{detail.campaign?.name ?? t('adhoc')}</MetaRow>
      {detail.campaign ? (
        <MetaRow label={t('dueOn')}>
          <span className={cn(detail.overdue && 'text-st-rejected')}>
            {formatKstDate(detail.campaign.dueOn)}
            {detail.overdue ? ` · ${t('overdue')}` : ''}
          </span>
        </MetaRow>
      ) : null}
      <MetaRow label={t('templateLabel')}>
        {`${version.template.name} v${version.template.versionNo}`}
      </MetaRow>
      <div className="my-1 h-px bg-surface-2" />
      {detail.assessor ? (
        <MetaRow label={t('assessor')}>
          <UserRef user={detail.assessor} />
        </MetaRow>
      ) : null}
      <MetaRow label={t('selfChecker')}>
        {detail.selfChecker ? <UserRef user={detail.selfChecker} /> : t('noSelfChecker')}
      </MetaRow>
      {selfState.required || selfState.submittedAt ? (
        <MetaRow label={t('selfCheckState')}>
          {selfState.submittedAt ? (
            <span title={formatKstDateTime(selfState.submittedAt)}>
              {t('submitted', { date: formatKstDate(selfState.submittedAt) })}
            </span>
          ) : (
            <span className="text-st-needs">{t('notSubmitted')}</span>
          )}
        </MetaRow>
      ) : null}
      {p?.reassign && detail.assessor ? (
        <ReassignButton
          code={detail.code}
          systemId={detail.system.id}
          assessor={detail.assessor}
          selfChecker={detail.selfChecker ?? null}
        />
      ) : null}
    </section>
  )
}

function MetaRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="flex items-baseline justify-between gap-3">
      <span className="shrink-0 text-xs font-bold text-muted">{label}</span>
      <span className="min-w-0 truncate text-right font-bold">{children}</span>
    </p>
  )
}
