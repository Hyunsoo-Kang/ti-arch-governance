import type { Schemas } from '@tig/api-client'
import { History } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { routes } from '@/shared/lib/routes'
import { LinksPanel } from '@/shared/review/links-panel'
import { UserRef } from '@/shared/ui/user-ref'
import { ReviewStatusBadge } from '../review-badges'

type Detail = Schemas['ReviewDetailDto']
type VersionStatus = Schemas['VersionStatus']

const DOT: Partial<Record<VersionStatus, string>> = {
  approved: 'bg-st-accepted',
  in_review: 'bg-st-review',
  rejected: 'bg-st-rejected',
}

export async function ReviewSidebar({ detail, versionNo }: { detail: Detail; versionNo: number }) {
  const t = await getTranslations('reviews.detail')
  return (
    <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
      <section
        aria-labelledby="meta-title"
        className="flex flex-col gap-2 rounded-2xl border bg-surface p-5 text-sm"
      >
        <h2 id="meta-title" className="sr-only">
          {t('owner')}
        </h2>
        <MetaRow label={t('system')}>{detail.system.name}</MetaRow>
        <MetaRow label={t('cycle')}>{detail.cycle.label ?? detail.cycle.name}</MetaRow>
        <MetaRow label={t('gate')}>{detail.gate.name}</MetaRow>
        {detail.owner ? (
          <MetaRow label={t('owner')}>
            <UserRef user={detail.owner} />
          </MetaRow>
        ) : null}
      </section>
      <section
        aria-labelledby="history-title"
        className="flex flex-col gap-2 rounded-2xl border bg-surface p-5"
      >
        <h2 id="history-title" className="flex items-center gap-2 text-base font-black text-brand">
          <History aria-hidden className="size-4" />
          {t('versions')}
        </h2>
        <ol className="relative flex flex-col gap-1 pl-4">
          <span aria-hidden className="absolute top-2 bottom-2 left-[5px] w-px bg-surface-2" />
          {[...(detail.versions ?? [])].reverse().map((v) => {
            const here = v.versionNo === versionNo
            return (
              <li key={v.versionNo} className="relative">
                <span
                  aria-hidden
                  className={cn(
                    'absolute top-3 -left-4 size-[11px] rounded-full border-2 border-surface',
                    DOT[v.status] ?? 'bg-muted/50',
                  )}
                />
                <Link
                  href={routes.reviews.version(detail.code, v.versionNo)}
                  aria-current={here ? 'page' : undefined}
                  className={cn(
                    'flex flex-wrap items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-background hover:text-primary',
                    here && 'bg-background font-bold',
                  )}
                >
                  <span className="font-mono text-xs">{`v${v.versionNo}`}</span>
                  <ReviewStatusBadge status={v.status} />
                  {v.approvedAt ? (
                    <span className="text-xs text-muted">{formatKstDate(v.approvedAt)}</span>
                  ) : null}
                </Link>
              </li>
            )
          })}
        </ol>
      </section>
      <LinksPanel code={detail.code} />
    </aside>
  )
}

function MetaRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="flex items-baseline justify-between gap-3">
      <span className="text-xs font-bold text-muted">{label}</span>
      <span className="min-w-0 truncate text-right font-bold">{children}</span>
    </p>
  )
}
