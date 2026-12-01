import 'server-only'
import { ClipboardCheck, EyeOff } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { serverApi } from '@/shared/lib/api/server'
import { NeedsReviewBadge, StatusBadge } from '@/shared/ui/status-badge'

/**
 * "이 산출물을 인용한 평가"(006 FR-018, 001 FR-026 양방향): 리뷰·ADR 상세 옆에 둔다.
 * 아래 방향 참조 중 종류가 증빙이고 CMP- 인용인 것만 모은다. 없으면 아무것도 그리지 않는다.
 */
export async function LinksPanel({ code }: { code: string }) {
  const [api, t] = await Promise.all([serverApi(), getTranslations('compliance.editor.citedBy')])
  const { data } = await api.GET('/api/v1/artifacts/{code}/links', { params: { path: { code } } })
  const rows = (data?.downstream ?? []).filter(
    (l) => l.relation === 'evidence' && l.citation.startsWith('CMP-'),
  )
  if (rows.length === 0) return null
  return (
    <section
      aria-labelledby={`cited-by-${code}`}
      className="flex flex-col gap-2 rounded-2xl border bg-surface p-5"
    >
      <h2 id={`cited-by-${code}`} className="flex items-center gap-2 text-base font-black text-brand">
        <ClipboardCheck aria-hidden className="size-4" />
        {t('title')}
        <span className="font-mono text-xs font-bold text-muted">{rows.length}</span>
      </h2>
      <ul className="flex flex-col gap-0.5">
        {rows.map((row) => {
          const cmp = row.citation.split('@')[0] ?? row.citation
          return (
            <li key={row.citation}>
              {row.accessible ? (
                <Link
                  href={`/compliance/${cmp}`}
                  className="group flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg px-2 py-1.5 text-sm hover:bg-background"
                >
                  <span className="font-mono text-xs font-bold text-muted group-hover:text-primary">
                    {row.citation}
                  </span>
                  {row.title ? <span className="min-w-0 truncate font-medium">{row.title}</span> : null}
                  {row.targetStatus ? <StatusBadge status={row.targetStatus} /> : null}
                  {row.needsReview ? <NeedsReviewBadge /> : null}
                </Link>
              ) : (
                <span className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted">
                  <EyeOff aria-hidden className="size-3.5" />
                  <span className="font-mono">{row.citation}</span>
                  {t('hidden')}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
