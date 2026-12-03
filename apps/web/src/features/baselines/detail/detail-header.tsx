import type { Schemas } from '@tig/api-client'
import { Archive, FileText, History, Pencil } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { formatKstDate } from '@/shared/lib/datetime'
import { routes } from '@/shared/lib/routes'
import { Citation } from '@/shared/ui/citation'
import { AreaTag, FactStrip, stagger } from '@/shared/ui/record'
import { NeedsReviewBadge, StatusBadge } from '@/shared/ui/status-badge'
import { UserRef } from '@/shared/ui/user-ref'
import { linkCls, Notice, VersionPills } from '@/shared/review/record-panels'

export function BaselineDetailHeader({
  code,
  detail,
  version,
  scopeLabel,
  ownItemCount,
}: {
  code: string
  detail: Schemas['BaselineDetailDto']
  version: Schemas['BaselineVersionDto']
  scopeLabel: string
  ownItemCount: number
}) {
  const t = useTranslations('baselines.detail')
  const latestApproved = version.latestApprovedVersionNo
  const stale =
    latestApproved !== null && version.versionNo !== latestApproved && version.status === 'superseded'
  return (
    <header className="m-fade-up flex flex-col gap-3" style={stagger(0)}>
      <div className="flex flex-wrap items-center gap-2">
        <Citation citation={version.citation} copyText={`${version.citation} ${version.name}`} />
        <StatusBadge status={version.status} className="px-2.5 py-1 text-sm font-bold" />
        {version.needsReview ? <NeedsReviewBadge /> : null}
      </div>
      <FactStrip
        rows={[
          { key: 'area', label: t('area'), value: <AreaTag area={version.area} /> },
          { key: 'scope', label: t('scope'), value: scopeLabel },
          {
            key: 'approvedAt',
            label: t('approvedAt'),
            value: version.approvedAt ? (
              <span className="tabular-nums">{formatKstDate(version.approvedAt)}</span>
            ) : (
              <span className="text-muted">{t('unapproved')}</span>
            ),
          },
          { key: 'owner', label: t('owner'), value: <UserRef user={detail.owner} /> },
          {
            key: 'items',
            label: t('itemsFact'),
            value: (
              <span className="tabular-nums">
                {t('itemsFactValue', { count: version.items.length })}
                {ownItemCount < version.items.length ? (
                  <span className="text-xs text-muted">
                    {' · '}
                    {t('itemsOwnValue', { count: ownItemCount })}
                  </span>
                ) : null}
              </span>
            ),
          },
          {
            key: 'version',
            label: t('version'),
            value: (
              <VersionPills
                namespace="baselines.detail"
                versions={detail.versions}
                currentNo={version.versionNo}
                hrefOf={(n) => routes.baselines.detail(code, n)}
              />
            ),
          },
        ]}
      />
      {stale ? (
        <Notice icon={History} tone="bg-st-needs/10" iconTone="text-st-needs">
          <span>
            {t('superseded')}{' '}
            <Link href={routes.baselines.detail(code)} className={linkCls}>
              {t('latest', { versionNo: latestApproved })}
            </Link>
          </span>
        </Notice>
      ) : null}
      {detail.lifecycle === 'deprecated' ? (
        <Notice icon={Archive} tone="bg-surface text-muted">
          <span>
            {t('deprecated')}
            {detail.replacedBy ? (
              <>
                {' '}
                <Link href={routes.baselines.detail(detail.replacedBy)} className={linkCls}>
                  {t('replacedBy', { code: detail.replacedBy })}
                </Link>
              </>
            ) : null}
          </span>
        </Notice>
      ) : null}
      {detail.openDraftVersionNo && version.versionNo !== detail.openDraftVersionNo ? (
        <p className="flex items-center gap-2 text-sm text-muted">
          <Pencil aria-hidden className="size-3.5" />
          <Link href={routes.baselines.detail(code, detail.openDraftVersionNo)} className={linkCls}>
            {t('openDraft', { versionNo: detail.openDraftVersionNo })}
          </Link>
        </p>
      ) : null}
      {version.overview.trim() ? null : (
        <p className="flex items-center gap-2 text-sm text-muted">
          <FileText aria-hidden className="size-3.5 shrink-0" />
          <span>
            <span className="font-bold">{t('overview')}</span> · {t('emptyField')}
          </span>
        </p>
      )}
    </header>
  )
}
