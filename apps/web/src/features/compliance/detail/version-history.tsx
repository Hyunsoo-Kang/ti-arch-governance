import type { Schemas } from '@tig/api-client'
import { History } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { routes } from '@/shared/lib/routes'
import { StageBadge } from './detail-badges'

export async function VersionHistory({
  detail,
  version,
}: {
  detail: Schemas['AssessmentDetailDto']
  version: Schemas['AssessmentVersionDto']
}) {
  const t = await getTranslations('compliance.detail')
  return (
    <section
      aria-labelledby="cmp-history-title"
      className="flex flex-col gap-2 rounded-2xl border bg-surface p-5"
    >
      <h2 id="cmp-history-title" className="flex items-center gap-2 text-base font-black text-brand">
        <History aria-hidden className="size-4" />
        {t('versions')}
      </h2>
      <ol className="relative flex flex-col gap-1 pl-4">
        <span aria-hidden className="absolute top-2 bottom-2 left-[5px] w-px bg-surface-2" />
        {[...(detail.versions ?? [])].reverse().map((v) => {
          const here = v.versionNo === version.versionNo
          return (
            <li key={v.versionNo} className="relative">
              <span
                aria-hidden
                className={cn(
                  'absolute top-3 -left-4 size-[11px] rounded-full border-2 border-surface',
                  v.status === 'approved'
                    ? 'bg-st-accepted'
                    : v.status === 'waived'
                      ? 'bg-st-waiver'
                      : v.status === 'in_review' || v.status === 'self_submitted'
                        ? 'bg-st-review'
                        : v.status === 'rejected'
                          ? 'bg-st-rejected'
                          : 'bg-muted/50',
                )}
              />
              <Link
                href={routes.compliance.version(detail.code, v.versionNo)}
                aria-current={here ? 'page' : undefined}
                className={cn(
                  'flex flex-wrap items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-background hover:text-primary',
                  here && 'bg-background font-bold',
                )}
              >
                <span className="font-mono text-xs">{`v${v.versionNo}`}</span>
                <StageBadge stage={v.status} />
                {v.approvedAt ? (
                  <span className="text-xs text-muted">{formatKstDate(v.approvedAt)}</span>
                ) : null}
              </Link>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
