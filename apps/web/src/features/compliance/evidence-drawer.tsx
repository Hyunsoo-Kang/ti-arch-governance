'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Check, FileText, History, Library, MessageSquareWarning, Quote, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { type ReactNode, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { SkeletonList } from '@/shared/ui/skeleton'
import { CITATIONS_MAX, type CitationView } from './item-answers'

type Candidates = Schemas['EvidenceCandidatesDto']

/** 평가 버전의 항목별 참고 증빙(모든 항목 한 번에). 서랍·"참고 증빙 n" 배지가 같이 쓴다 */
export function useEvidenceCandidates(code: string, versionNo: number, enabled = true) {
  return useQuery({
    queryKey: ['cmp-evidence', code, versionNo],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const list = await unwrap(
        api.GET('/api/v1/compliance/assessments/{code}/versions/{versionNo}/evidence-candidates', {
          params: { path: { code, versionNo } },
        }),
      )
      return new Map(list.map((c) => [c.key, c] as const))
    },
  })
}

export function candidateCount(c: Candidates | undefined): number {
  if (!c) return 0
  return c.checklist.length + c.findings.length + c.adrs.length + (c.previousException ? 1 : 0)
}

/** 후보 → 인용 보기(인용 칩에 바로 쓸 수 있게 현재 상태를 함께) */
function viewsOf(c: Candidates): Map<string, CitationView> {
  const out = new Map<string, CitationView>()
  for (const a of c.checklist)
    out.set(a.citation, {
      code: a.code,
      versionNo: a.versionNo,
      target: 'checklist',
      no: a.no,
      label: a.citation,
      title: a.question,
      retired: false,
      currentStatus: null,
      answer: a.answer,
      severity: null,
    })
  for (const f of c.findings)
    out.set(f.citation, {
      code: f.code,
      versionNo: f.versionNo,
      target: 'finding',
      no: f.no,
      label: f.citation,
      title: f.title,
      retired: false,
      currentStatus: f.status,
      answer: null,
      severity: f.severity,
    })
  for (const a of c.adrs)
    out.set(a.citation, {
      code: a.code,
      versionNo: a.versionNo,
      target: 'version',
      label: a.citation,
      title: a.title,
      retired: false,
      currentStatus: null,
      answer: null,
      severity: null,
    })
  return out
}

const SEVERITY_TONE = {
  high: 'bg-st-rejected text-white',
  medium: 'bg-st-needs text-white',
  low: 'bg-surface-2 text-muted',
} as const

/**
 * 증빙 후보 서랍(T047, FR-016·FR-017): 항목 옆 "참고 증빙 n"을 누르면 오른쪽에서 열린다.
 * 리뷰 체크리스트 응답·지적사항(심각도·상태)·ADR 예외를 여러 개 골라 한 번에 인용한다(항목당 최대 5개).
 */
export function EvidenceDrawer({
  code,
  versionNo,
  itemKey,
  cited,
  disabled,
  onCite,
}: {
  code: string
  versionNo: number
  itemKey: string
  /** 이미 인용한 것(라벨) */
  cited: CitationView[]
  disabled: boolean
  onCite: (added: CitationView[]) => void
}) {
  const t = useTranslations('compliance.editor.evidence')
  const ta = useTranslations('compliance.editor.answer')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const query = useEvidenceCandidates(code, versionNo)
  const candidates = query.data?.get(itemKey)
  const count = candidateCount(candidates)
  const views = candidates ? viewsOf(candidates) : new Map<string, CitationView>()
  const citedLabels = new Set(cited.map((c) => c.label))
  const left = Math.max(0, CITATIONS_MAX - cited.length - picked.length)

  const toggle = (label: string) =>
    setPicked((p) => (p.includes(label) ? p.filter((x) => x !== label) : left > 0 ? [...p, label] : p))

  const cite = () => {
    onCite(picked.flatMap((label) => views.get(label) ?? []))
    setPicked([])
    setOpen(false)
  }

  if (query.isSuccess && count === 0) return null

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setPicked([])
      }}
    >
      <Dialog.Trigger asChild>
        <button
          type="button"
          disabled={query.isPending}
          className="group inline-flex w-fit items-center gap-1.5 rounded-full border border-dashed px-3 py-1 text-xs font-bold text-muted transition-colors hover:border-primary hover:text-brand focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-50"
        >
          <Library aria-hidden className="size-3.5 transition-transform group-hover:-rotate-6" />
          {t('open', { count })}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/40 backdrop-blur-[2px]" />
        <Dialog.Content className="m-sheet-in fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col bg-background shadow-[0_0_60px_-10px_rgb(5_20_105/0.4)] focus:outline-none">
          <div className="flex items-start justify-between gap-4 border-b px-6 py-5">
            <div>
              <p className="font-mono text-xs font-bold text-muted">{itemKey}</p>
              <Dialog.Title className="mt-0.5 text-lg font-black text-brand">{t('title')}</Dialog.Title>
              <Dialog.Description className="mt-1 text-xs leading-relaxed text-muted">
                {t('lead', { max: CITATIONS_MAX })}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('close')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            {query.isPending ? (
              <SkeletonList rows={4} itemClassName="p-3" />
            ) : query.isError ? (
              <Alert tone="error">{problem(query.error)}</Alert>
            ) : candidates ? (
              <div className="flex flex-col gap-7">
                <Group icon={FileText} title={t('checklist')} count={candidates.checklist.length}>
                  {candidates.checklist.map((a) => (
                    <Pick
                      key={a.citation}
                      label={a.citation}
                      on={picked.includes(a.citation)}
                      cited={citedLabels.has(a.citation)}
                      blocked={left === 0}
                      disabled={disabled}
                      onToggle={toggle}
                      meta={
                        <>
                          <span className="text-muted">{a.gate}</span>
                          {a.answer ? (
                            <span
                              className={cn(
                                'rounded-full px-1.5 font-bold',
                                a.answer === 'met'
                                  ? 'bg-st-accepted/12 text-st-accepted'
                                  : a.answer === 'unmet'
                                    ? 'bg-st-rejected/12 text-st-rejected'
                                    : 'bg-surface-2 text-muted',
                              )}
                            >
                              {ta(a.answer)}
                            </span>
                          ) : null}
                          {a.otherVersion ? (
                            <span className="rounded-full border border-st-needs/50 px-1.5 font-bold text-st-needs">
                              {t('otherVersion')}
                            </span>
                          ) : null}
                        </>
                      }
                    >
                      <span className="font-bold">{a.question}</span>
                      {a.note ? <span className="mt-0.5 line-clamp-2 text-muted">{a.note}</span> : null}
                    </Pick>
                  ))}
                </Group>
                <Group icon={MessageSquareWarning} title={t('findings')} count={candidates.findings.length}>
                  {candidates.findings.map((f) => (
                    <Pick
                      key={f.citation}
                      label={f.citation}
                      on={picked.includes(f.citation)}
                      cited={citedLabels.has(f.citation)}
                      blocked={left === 0}
                      disabled={disabled}
                      onToggle={toggle}
                      meta={
                        <>
                          <span className={cn('rounded-full px-1.5 font-bold', SEVERITY_TONE[f.severity])}>
                            {t(`severity.${f.severity}`)}
                          </span>
                          <span className="font-bold text-muted">{t(`status.${f.status}`)}</span>
                        </>
                      }
                    >
                      <span className="font-bold">{f.title}</span>
                    </Pick>
                  ))}
                </Group>
                <Group icon={Quote} title={t('adrs')} count={candidates.adrs.length}>
                  {candidates.adrs.map((a) => (
                    <Pick
                      key={a.citation}
                      label={a.citation}
                      on={picked.includes(a.citation)}
                      cited={citedLabels.has(a.citation)}
                      blocked={left === 0}
                      disabled={disabled}
                      onToggle={toggle}
                    >
                      <span className="font-bold">{a.title}</span>
                      {a.exceptionReason ? (
                        <span className="mt-0.5 line-clamp-2 text-muted">{a.exceptionReason}</span>
                      ) : null}
                    </Pick>
                  ))}
                </Group>
                {candidates.previousException ? (
                  <section aria-labelledby={`prev-${itemKey}`} className="flex flex-col gap-2">
                    <h3
                      id={`prev-${itemKey}`}
                      className="flex items-center gap-2 text-xs font-black tracking-wide text-muted uppercase"
                    >
                      <History aria-hidden className="size-3.5" />
                      {t('previous')}
                    </h3>
                    <p
                      className={cn(
                        'rounded-xl border p-3 text-xs leading-relaxed',
                        candidates.previousException.expired && 'border-dashed text-muted',
                      )}
                    >
                      <span className="font-mono font-bold">{candidates.previousException.from}</span>{' '}
                      {candidates.previousException.kind === 'adr' && candidates.previousException.adr
                        ? t('previousAdr', { adr: candidates.previousException.adr })
                        : t('previousOwn')}
                      {candidates.previousException.expiresOn ? (
                        <>
                          {' · '}
                          {candidates.previousException.expired
                            ? t('previousExpired', { date: candidates.previousException.expiresOn })
                            : t('previousValid', { date: candidates.previousException.expiresOn })}
                        </>
                      ) : null}
                    </p>
                  </section>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4">
            <p className="text-xs text-muted tabular-nums" aria-live="polite">
              {t('limit', { max: CITATIONS_MAX, left })}
            </p>
            <Button type="button" disabled={disabled || picked.length === 0} onClick={cite}>
              <Quote aria-hidden className="size-4" />
              {t('cite', { count: picked.length })}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Group({
  icon: Icon,
  title,
  count,
  children,
}: {
  icon: typeof FileText
  title: string
  count: number
  children: ReactNode
}) {
  if (count === 0) return null
  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 text-xs font-black tracking-wide text-muted">
        <Icon aria-hidden className="size-3.5" />
        {title}
        <span className="font-mono">{count}</span>
      </h3>
      <ul className="flex flex-col gap-1.5">{children}</ul>
    </section>
  )
}

function Pick({
  label,
  on,
  cited,
  blocked,
  disabled,
  meta,
  children,
  onToggle,
}: {
  label: string
  on: boolean
  cited: boolean
  blocked: boolean
  disabled: boolean
  meta?: ReactNode
  children: ReactNode
  onToggle: (label: string) => void
}) {
  const t = useTranslations('compliance.editor.evidence')
  const inactive = disabled || cited || (blocked && !on)
  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={on || cited}
        aria-disabled={inactive || undefined}
        onClick={() => (inactive ? undefined : onToggle(label))}
        className={cn(
          'flex w-full items-start gap-3 rounded-xl border p-3 text-left text-xs leading-relaxed transition-all duration-200 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
          on ? 'border-primary bg-primary/5 shadow-card' : 'hover:border-muted',
          inactive && !on && 'cursor-not-allowed opacity-60 hover:border-border',
        )}
      >
        <span
          aria-hidden
          className={cn(
            'mt-0.5 grid size-4 shrink-0 place-items-center rounded border transition-colors',
            on || cited ? 'border-primary bg-primary text-white' : 'bg-background',
            cited && 'border-muted bg-muted',
          )}
        >
          {on || cited ? <Check className="m-check-pop size-3" strokeWidth={3} /> : null}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-mono font-bold text-foreground">{label}</span>
            {meta}
            {cited ? <span className="font-bold text-muted">· {t('cited')}</span> : null}
          </span>
          {children}
        </span>
      </button>
    </li>
  )
}
