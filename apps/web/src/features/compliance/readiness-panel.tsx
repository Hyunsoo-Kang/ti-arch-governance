'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { AlertTriangle, CheckCircle2, Info, Send, ShieldCheck } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { Skeleton } from '@/shared/ui/skeleton'
import { GradeBadge } from './detail-badges'
import { RequestDialog } from './request-dialog'
import { ScoreDial } from './score-dial'

type ReadinessItem = Schemas['CmpReadinessItemDto']
type Counts = Schemas['CountsDto']

/** 문제 항목 키(K-3·B-1) */
const keysOf = (item: ReadinessItem): string[] => item.itemKeys ?? []

const COUNT_TONE: Record<Exclude<keyof Counts, 'total'>, string> = {
  compliant: 'bg-st-accepted',
  exception: 'bg-st-waiver',
  noncompliant: 'bg-st-rejected',
  na: 'bg-muted/40',
}

/**
 * 결재 요청 전 사전 검사(006 FR-027·FR-033): 막는 문제·참고 경고·준수율과 등급 미리보기·예외 결재자 요건.
 * 막는 문제가 없을 때만 결재 요청 대화상자를 연다.
 */
export function ReadinessPanel({
  code,
  versionNo,
  etag,
}: {
  code: string
  /** 결재를 요청할(최신) 버전 */
  versionNo: number
  /** 그 버전의 etag(보이는 버전이 최신일 때만) */
  etag?: string | undefined
}) {
  const t = useTranslations('compliance.detail.readiness')
  const problem = useProblemMessage()
  const router = useRouter()
  const readiness = useQuery({
    queryKey: ['cmp-readiness', code],
    queryFn: () =>
      unwrap(api.GET('/api/v1/compliance/assessments/{code}/readiness', { params: { path: { code } } })),
  })
  const data = readiness.data
  const blocked = (data?.problems.length ?? 1) > 0

  const jump = (item: ReadinessItem) => {
    const keys = keysOf(item)
    return keys.length > 0 ? (
      <span className="ml-1 inline-flex flex-wrap gap-1">
        {keys.map((key) => (
          <a
            key={key}
            href={`#item-${key}`}
            className="rounded-full bg-surface-2 px-1.5 font-mono text-[11px] font-bold text-foreground hover:bg-primary/10"
          >
            {key}
          </a>
        ))}
      </span>
    ) : null
  }

  return (
    <section
      aria-labelledby="cmp-readiness-title"
      aria-busy={readiness.isFetching}
      className="flex flex-col gap-4 rounded-2xl border bg-surface p-5"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="cmp-readiness-title" className="text-base font-black text-brand">
          {t('title')}
        </h2>
        <span className="ml-auto">
          <RequestDialog
            code={code}
            versionNo={versionNo}
            etag={etag}
            requirements={data?.requirements ?? []}
            disabled={blocked}
            onDone={() => router.refresh()}
            trigger={
              <Button type="button" size="sm" className="rounded-full" disabled={blocked}>
                <Send aria-hidden className="size-4" />
                {t('request')}
              </Button>
            }
          />
        </span>
      </div>

      {readiness.isError ? (
        <Alert tone="error">{problem(readiness.error)}</Alert>
      ) : !data ? (
        <div className="flex items-center gap-5">
          <Skeleton className="size-20 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3 w-[70%]" />
            <Skeleton className="h-3 w-[50%]" />
            <Skeleton className="h-3 w-[60%]" />
          </div>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
          <div className="flex items-center gap-3 sm:flex-col sm:items-center">
            <ScoreDial
              size="sm"
              rate={data.score.rate}
              grade={data.score.grade}
              passThreshold={data.score.passThreshold}
            />
            <div className="flex flex-col items-start gap-1 sm:items-center">
              <span className="text-[11px] font-bold text-muted">{t('preview')}</span>
              <GradeBadge grade={data.score.grade} />
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <CountsBar counts={data.score.counts} />
            {data.problems.length === 0 ? (
              <p className="flex items-center gap-1.5 text-sm font-bold text-st-accepted">
                <CheckCircle2 aria-hidden className="size-4" />
                {t('ready')}
              </p>
            ) : (
              <div className="flex flex-col gap-1.5">
                <p className="text-xs font-black text-danger">{t('problems', { n: data.problems.length })}</p>
                <ul className="flex flex-col gap-1.5">
                  {data.problems.map((p) => (
                    <li
                      key={p.code + keysOf(p).join(',')}
                      className="flex items-start gap-1.5 text-sm text-danger"
                    >
                      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
                      <span>
                        {p.message}
                        {jump(p)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {data.warnings.length > 0 ? (
              <ul className="flex flex-col gap-1.5">
                {data.warnings.map((w) => (
                  <li key={w.code} className="flex items-start gap-1.5 text-xs text-muted">
                    <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                    <span>
                      <span className="font-bold">{t('warning')}</span> · {w.message}
                      {jump(w)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            {data.requirements.length > 0 ? (
              <div className="flex flex-col gap-1.5 rounded-xl border border-st-waiver/40 bg-st-waiver/6 p-3">
                <p className="flex items-center gap-1.5 text-xs font-black text-st-waiver">
                  <ShieldCheck aria-hidden className="size-3.5" />
                  {t('requirements')}
                </p>
                <ul className="flex flex-col gap-1 text-xs">
                  {data.requirements.map((r) => (
                    <li key={r.key} className="flex flex-wrap items-center gap-x-2">
                      <span className="font-mono font-bold">{r.label}</span>
                      <span className="text-muted">
                        {t('requirement', { area: r.area, divisions: r.divisions.join(', ') })}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </section>
  )
}

/** 판정 분포 띠: 준수·예외 승인·미준수·해당 없음 */
export function CountsBar({ counts, className }: { counts: Counts; className?: string }) {
  const t = useTranslations('compliance.detail.counts')
  const keys = ['compliant', 'exception', 'noncompliant', 'na'] as const
  const total = Math.max(counts.total, 1)
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <span aria-hidden className="flex h-2 overflow-hidden rounded-full bg-surface-2">
        {keys.map((k) => (
          <span
            key={k}
            className={cn(
              'h-full transition-[width] duration-700 ease-out motion-reduce:transition-none',
              COUNT_TONE[k],
            )}
            style={{ width: `${(counts[k] / total) * 100}%` }}
          />
        ))}
      </span>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
        {keys.map((k) => (
          <li key={k} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2 rounded-full', COUNT_TONE[k])} />
            {t(k)}
            <span className="font-bold text-foreground tabular-nums">{counts[k]}</span>
          </li>
        ))}
        <li className="tabular-nums">{t('total', { n: counts.total })}</li>
      </ul>
    </div>
  )
}
