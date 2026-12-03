import type { Schemas } from '@tig/api-client'
import { Archive, GitBranch, History, Lightbulb, Pencil } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { routes } from '@/shared/lib/routes'
import { Citation } from '@/shared/ui/citation'
import { stagger } from '@/shared/ui/record'
import { NeedsReviewBadge } from '@/shared/ui/status-badge'
import { UserRef } from '@/shared/ui/user-ref'
import { ReturnProposalDialog } from '../adr-actions'
import { AdrStatusBadge } from '../adr-status-badge'
import { FactStrip } from './fact-strip'
import { linkCls, Notice, noticeCls, VersionPills } from '@/shared/review/record-panels'

export function AdrDetailHeader({
  code,
  detail,
  version,
  scopeLabel,
  supersededBy,
  isCurrent,
}: {
  code: string
  detail: Schemas['AdrDetailDto']
  version: Schemas['AdrVersionDto']
  scopeLabel: string
  supersededBy: { code: string; title: string } | null
  isCurrent: boolean
}) {
  const t = useTranslations('adrs')
  return (
    <header className="m-fade-up flex flex-col gap-3" style={stagger(0)}>
      <div className="flex flex-wrap items-center gap-2">
        <Citation citation={version.citation} copyText={`${version.citation} ${version.title}`} />
        <AdrStatusBadge
          status={version.displayStatus}
          supersededBy={supersededBy?.code ?? null}
          className="px-2.5 py-1 text-sm font-bold"
        />
        {version.needsReview ? <NeedsReviewBadge /> : null}
      </div>
      <FactStrip
        area={version.area}
        scope={scopeLabel}
        project={detail.project}
        decidedAt={version.approvedAt ? formatKstDate(version.approvedAt) : null}
        owner={<UserRef user={detail.owner} />}
        versions={
          <VersionPills
            namespace="adrs.detail"
            versions={detail.versions}
            currentNo={version.versionNo}
            hrefOf={(n) => routes.adrs.detail(code, n)}
          />
        }
      />
      {supersededBy ? (
        <Notice icon={GitBranch} tone="bg-st-superseded/10" iconTone="text-st-superseded">
          <span>
            {t('detail.superseded', { code: supersededBy.code })}{' '}
            <Link href={routes.adrs.detail(supersededBy.code)} className={linkCls}>
              {supersededBy.code}
              {supersededBy.title ? ` ${supersededBy.title}` : ''}
            </Link>
          </span>
        </Notice>
      ) : detail.lifecycle === 'deprecated' ? (
        <Notice icon={Archive} tone="bg-surface text-muted">
          {t('detail.deprecated')}
        </Notice>
      ) : null}
      {!isCurrent && version.latestApprovedVersionNo && version.status === 'superseded' ? (
        <Notice icon={History} tone="bg-st-needs/10" iconTone="text-st-needs">
          <span>
            {t('detail.supersededVersion')}{' '}
            <Link href={routes.adrs.detail(code)} className={linkCls}>
              {t('detail.latest', { versionNo: version.latestApprovedVersionNo })}
            </Link>
          </span>
        </Notice>
      ) : null}
      {detail.openDraftVersionNo && version.versionNo !== detail.openDraftVersionNo ? (
        <p className="flex items-center gap-2 text-sm text-muted">
          <Pencil aria-hidden className="size-3.5" />
          <Link href={routes.adrs.detail(code, detail.openDraftVersionNo)} className={linkCls}>
            {t('detail.openDraft', { versionNo: detail.openDraftVersionNo })}
          </Link>
        </p>
      ) : null}
      {version.proposal ? (
        <div className={cn(noticeCls, 'flex-wrap items-center bg-st-waiver/10 text-st-waiver')}>
          <Lightbulb aria-hidden className="size-4 shrink-0" />
          <span className="min-w-0 flex-1">{t('editor.proposal.waiting')}</span>
          {version.permissions.returnProposal ? <ReturnProposalDialog code={code} /> : null}
        </div>
      ) : null}
    </header>
  )
}
