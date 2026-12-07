'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { ArrowUpRight, CalendarClock, Radar, RefreshCw, Rocket, ShieldAlert } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { Button, heroButtonClass } from '@/shared/ui/button'
import { Input } from '@/shared/ui/field'

type Intel = Schemas['TechIntelDto']
type Severity = 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW'

const SEVERITY_TONE: Record<Severity, string> = {
  CRITICAL: 'bg-st-rejected text-white',
  HIGH: 'bg-st-rejected/15 text-st-rejected',
  MODERATE: 'bg-st-needs/15 text-st-needs',
  LOW: 'bg-surface-2 text-muted',
}

const serious = (intel: Intel) =>
  intel.vulnerabilities.bySeverity.CRITICAL + intel.vulnerabilities.bySeverity.HIGH

/** 기준표 카드 아래 한 줄: 최소 버전의 지원 종료·취약점. 아무 일 없으면 그리지 않는다 */
export function IntelBadges({ intel }: { intel: Intel | null }) {
  const t = useTranslations('baselines.intel')
  if (!intel) return null
  const state = intel.cycle?.state
  const vulns = intel.vulnerabilities.total
  if (state !== 'eol' && state !== 'soon' && vulns === 0) return null
  return (
    <span className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] font-semibold">
      {state === 'eol' || state === 'soon' ? (
        <span
          className={cn(
            'inline-flex items-center gap-0.5 rounded-full px-1.5 py-px',
            state === 'eol' ? 'bg-st-rejected/15 text-st-rejected' : 'bg-st-needs/15 text-st-needs',
          )}
        >
          <CalendarClock aria-hidden className="size-3" />
          {state === 'eol' ? t('eol') : t('eolSoon')}
        </span>
      ) : null}
      {vulns > 0 ? (
        <span
          className={cn(
            'inline-flex items-center gap-0.5 rounded-full px-1.5 py-px',
            serious(intel) > 0 ? 'bg-st-rejected/15 text-st-rejected' : 'bg-st-needs/15 text-st-needs',
          )}
        >
          <ShieldAlert aria-hidden className="size-3" />
          {t('vulnCount', { n: vulns })}
        </span>
      ) : null}
    </span>
  )
}

function SourceEditor({
  technologyId,
  intel,
  onDone,
}: {
  technologyId: string
  intel: Intel
  onDone: () => void
}) {
  const t = useTranslations('baselines.intel')
  const queryClient = useQueryClient()
  const problem = useProblemMessage()
  const [eol, setEol] = useState(intel.eolProduct ?? '')
  const [osv, setOsv] = useState(intel.osvPackage ?? '')
  const save = useMutation({
    mutationFn: (body: { eolProduct: string | null; osvPackage: string | null }) =>
      unwrap(
        api.PUT('/api/v1/technologies/{id}/intel-source', { params: { path: { id: technologyId } }, body }),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['radar'] })
      onDone()
    },
  })
  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate({ eolProduct: eol.trim() || null, osvPackage: osv.trim() || null })
      }}
    >
      <label className="grid gap-1 text-[11px] font-bold text-muted">
        {t('eolProduct')}
        <Input
          uiSize="sm"
          value={eol}
          placeholder={t('eolPlaceholder')}
          onChange={(e) => setEol(e.target.value)}
        />
      </label>
      <label className="grid gap-1 text-[11px] font-bold text-muted">
        {t('osvPackage')}
        <Input
          uiSize="sm"
          value={osv}
          placeholder={t('osvPlaceholder')}
          onChange={(e) => setOsv(e.target.value)}
          className="font-mono"
        />
      </label>
      <p className="text-[11px] leading-relaxed text-muted">{t('sourceHint')}</p>
      {save.error ? <p className="text-[11px] text-danger">{problem(save.error)}</p> : null}
      <div className="flex justify-end gap-1.5">
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          {t('cancel')}
        </Button>
        <Button type="submit" size="sm" disabled={save.isPending}>
          {t('save')}
        </Button>
      </div>
    </form>
  )
}

/** 기준표 상세 패널의 '공식 동향' 묶음 */
export function IntelSection({
  intel,
  technologyId,
  minVersionLabel,
  canManage,
}: {
  intel: Intel | null
  technologyId: string
  minVersionLabel: string
  canManage: boolean
}) {
  const t = useTranslations('baselines.intel')
  const [editing, setEditing] = useState(false)
  const empty: Intel = {
    eolProduct: null,
    osvPackage: null,
    pinned: false,
    latestVersion: null,
    latestReleasedOn: null,
    checkedAt: null,
    error: null,
    cycle: null,
    vulnerabilities: {
      total: 0,
      bySeverity: { CRITICAL: 0, HIGH: 0, MODERATE: 0, LOW: 0, UNKNOWN: 0 },
      top: [],
    },
  }
  const view = intel ?? empty
  if (!intel && !canManage) return null
  const cycle = view.cycle
  return (
    <section aria-labelledby="radar-intel-title" className="flex flex-col gap-3 border-t pt-3">
      <div className="flex items-center justify-between gap-2">
        <h3 id="radar-intel-title" className="inline-flex items-center gap-1.5 text-xs font-black text-brand">
          <Radar aria-hidden className="size-3.5" />
          {t('title')}
        </h3>
        {canManage && !editing ? (
          <Button
            type="button"
            size="sm"
            variant="link"
            className="h-auto px-0 text-[11px]"
            onClick={() => setEditing(true)}
          >
            {t('editSource')}
          </Button>
        ) : null}
      </div>

      {editing ? (
        <SourceEditor technologyId={technologyId} intel={view} onDone={() => setEditing(false)} />
      ) : !intel ? (
        <p className="text-xs text-muted">{t('unlinked')}</p>
      ) : (
        <>
          <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-xs">
            <dt className="text-muted">{t('latest')}</dt>
            <dd className="inline-flex items-center gap-1 font-mono font-bold">
              <Rocket aria-hidden className="size-3 text-primary" />
              {view.latestVersion ?? '—'}
              {view.latestReleasedOn ? (
                <span className="font-sans font-normal text-muted">· {view.latestReleasedOn}</span>
              ) : null}
            </dd>
            <dt className="text-muted">{t('minCycle', { version: minVersionLabel })}</dt>
            <dd>
              {cycle ? (
                <span
                  className={cn(
                    'font-bold',
                    cycle.state === 'eol' && 'text-st-rejected',
                    cycle.state === 'soon' && 'text-st-needs',
                  )}
                >
                  {t(`state.${cycle.state}`, {
                    cycle: cycle.name,
                    date: cycle.eolFrom ?? '',
                  })}
                </span>
              ) : (
                <span className="text-muted">{t('noCycle')}</span>
              )}
            </dd>
          </dl>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold text-muted">
              {view.osvPackage ? t('vulnTitle', { n: view.vulnerabilities.total }) : t('vulnUnlinked')}
            </span>
            {view.vulnerabilities.top.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {view.vulnerabilities.top.map((v) => (
                  <li key={v.osvId}>
                    <a
                      href={`https://osv.dev/vulnerability/${encodeURIComponent(v.osvId)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="group flex items-start gap-1.5 rounded-lg px-1.5 py-1 text-xs hover:bg-surface-2"
                    >
                      {v.severity ? (
                        <span
                          className={cn(
                            'mt-px shrink-0 rounded px-1 text-[10px] font-black',
                            SEVERITY_TONE[v.severity],
                          )}
                        >
                          {v.severity}
                        </span>
                      ) : null}
                      <span className="min-w-0">
                        <span className="font-mono font-bold group-hover:underline">{v.cve ?? v.osvId}</span>{' '}
                        <span className="text-muted">{v.summary}</span>
                      </span>
                      <ArrowUpRight aria-hidden className="mt-0.5 size-3 shrink-0 text-muted" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <p className="text-[11px] leading-relaxed text-muted">
            {view.eolProduct ? (
              <a
                href={`https://endoflife.date/${view.eolProduct}`}
                target="_blank"
                rel="noreferrer"
                className="text-link hover:underline"
              >
                {t('eolLink', { product: view.eolProduct })}
              </a>
            ) : null}
            {view.osvPackage ? <span className="font-mono"> · {view.osvPackage}</span> : null}
            {view.checkedAt ? (
              <span> · {t('checkedAt', { at: formatKstDateTime(view.checkedAt) })}</span>
            ) : null}
            {view.pinned ? <span> · {t('pinned')}</span> : null}
            {view.error ? (
              <span className="text-st-rejected"> · {t('failed', { error: view.error })}</span>
            ) : null}
          </p>
        </>
      )}
    </section>
  )
}

/** 관리자: 기술 동향을 지금 확인(매일 배치를 기다리지 않고) */
export function RunIntelButton() {
  const t = useTranslations('baselines.intel')
  const queryClient = useQueryClient()
  const problem = useProblemMessage()
  const [note, setNote] = useState<string | null>(null)
  const run = useMutation({
    mutationFn: () => unwrap(api.POST('/api/v1/tech-intel/run')),
    onSuccess: async (result) => {
      setNote(t('ran', { n: result.technologies, notified: result.notified }))
      await queryClient.invalidateQueries({ queryKey: ['radar'] })
    },
    onError: (error) => setNote(problem(error)),
  })
  return (
    <span className="inline-flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        className={heroButtonClass}
        disabled={run.isPending}
        onClick={() => {
          setNote(null)
          run.mutate()
        }}
      >
        <RefreshCw aria-hidden strokeWidth={1.75} className={cn('size-4', run.isPending && 'animate-spin')} />
        {run.isPending ? t('running') : t('run')}
      </Button>
      {note ? (
        <span role="status" className="text-xs text-white/80">
          {note}
        </span>
      ) : null}
    </span>
  )
}
