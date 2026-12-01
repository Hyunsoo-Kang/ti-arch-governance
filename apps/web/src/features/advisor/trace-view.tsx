'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { SkeletonList } from '@/shared/ui/skeleton'

/** 조사 기록(FR-013): 도구 호출 순서·조건·돌려준 인용. 요구사항 원문은 없다 */
export function TraceView({ id }: { id: string }) {
  const t = useTranslations('advisor.trace')
  const tt = useTranslations('advisor.request.tools')
  const trace = useQuery({
    queryKey: ['advisor-trace', id],
    queryFn: () => unwrap(api.GET('/api/v1/advisor/requests/{id}/trace', { params: { path: { id } } })),
  })
  if (trace.isPending) return <SkeletonList rows={4} />
  return (
    <ol className="flex max-h-[28rem] flex-col gap-2 overflow-y-auto">
      {(trace.data ?? []).map((c) => (
        <li key={c.seq} className="rounded-xl border bg-background p-3 text-xs">
          <p className="flex items-center justify-between gap-2 font-bold text-foreground">
            <span>
              <span className="font-mono text-muted">{c.seq}.</span> {tt.has(c.tool) ? tt(c.tool) : c.tool}
            </span>
            <span className="font-mono text-muted tabular-nums">{t('ms', { n: c.durationMs })}</span>
          </p>
          <p className="mt-1 truncate font-mono text-[11px] text-muted">{JSON.stringify(c.args)}</p>
          <p className="mt-1 text-muted">
            {t('returned', { n: c.returnedCitations.length })}
            {c.excludedByPolicy > 0 ? ` · ${t('excluded', { n: c.excludedByPolicy })}` : ''}
            {c.truncated ? ` · ${t('truncated')}` : ''}
            {c.error ? ` · ${t('error')}` : ''}
          </p>
        </li>
      ))}
    </ol>
  )
}
