'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Check, Plus, ScanSearch, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { DraftScoreBoard } from './draft-score-board'
import { ResearchOrbit } from './research-orbit'

type Finding = Schemas['DraftFindingDto']
const RUNNING = new Set(['queued', 'scoping', 'researching', 'verifying'])

/** 편집기가 AI 점검 패널에 주는 것(feature 간 import 없이 app 계층이 끼운다) */
export interface AiCheckContext {
  /** 점검할 초안 `CODE@vN` */
  target: string
  editable: boolean
  /** 근거를 편집기 상태에 넣는다(자동 저장·If-Match는 편집기 규칙). 이미 있으면 false */
  addGround: (citation: string) => boolean
}

/**
 * 초안 AI 점검(US4, FR-014~FR-016): 결재·검토 요청 전에 내용 수준 누락을 본다. 권고일 뿐 요청을 막지 않는다.
 */
export function AiCheckPanel({ target, editable, addGround }: AiCheckContext) {
  const t = useTranslations('advisor.check')
  const tc = useTranslations('advisor.check.category')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const [requestId, setRequestId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [code, versionNo] = target.split('@v')
  const last = useQuery({
    queryKey: ['advisor-last-check', target],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/advisor/drafts/{code}/v/{versionNo}/last-check', {
          params: { path: { code: code ?? '', versionNo: Number(versionNo) } },
        }),
      ),
  })
  const shownId = requestId ?? last.data?.requestId ?? null
  const request = useQuery({
    queryKey: ['advisor-request', shownId],
    enabled: shownId !== null,
    refetchInterval: (q) => (RUNNING.has(q.state.data?.status ?? '') ? 2000 : false),
    queryFn: () =>
      unwrap(api.GET('/api/v1/advisor/requests/{id}', { params: { path: { id: shownId ?? '' } } })),
  })
  const running = request.data ? RUNNING.has(request.data.status) : false
  const findings = request.data?.findings ?? []
  const open = findings.filter((f) => f.resolution === 'open')

  async function start() {
    setError(null)
    try {
      const created = await unwrap(
        api.POST('/api/v1/advisor/requests', { body: { kind: 'draft_check', target } }),
      )
      setRequestId(created.id)
    } catch (cause) {
      setError(problem(cause))
    }
  }

  async function addFrom(finding: Finding) {
    if (!finding.suggestedGround || !shownId) return
    addGround(finding.suggestedGround)
    // 편집기가 자동 저장(1.5초)한 뒤에 출처를 남긴다. 저장 전이면 서버가 거부하므로 몇 번 다시 시도한다
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 2000))
      try {
        await unwrap(
          api.POST('/api/v1/advisor/requests/{id}/applications', {
            params: { path: { id: shownId } },
            body: {
              action: 'ground_added',
              target,
              citation: finding.suggestedGround,
              findingSeq: finding.seq,
            },
          }),
        )
        await client.invalidateQueries({ queryKey: ['advisor-request', shownId] })
        return
      } catch {
        // 아직 저장 전
      }
    }
    setError(t('notSaved'))
  }

  async function dismiss(finding: Finding) {
    if (!shownId) return
    await unwrap(
      api.PATCH('/api/v1/advisor/requests/{id}/findings/{seq}', {
        params: { path: { id: shownId, seq: finding.seq } },
        body: { resolution: 'dismissed' },
      }),
    ).catch((cause: unknown) => setError(problem(cause)))
    await client.invalidateQueries({ queryKey: ['advisor-request', shownId] })
  }

  return (
    <section aria-labelledby="ai-check" className="flex flex-col gap-4 rounded-2xl border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="ai-check" className="flex items-center gap-2 text-base font-black text-brand">
            <ScanSearch aria-hidden className="size-5" />
            {t('title')}
          </h2>
          <p className="mt-1 text-xs text-muted">
            {last.data?.checkedAt
              ? t('last', { at: formatKstDateTime(last.data.checkedAt), n: last.data.openFindings })
              : t('never')}
          </p>
        </div>
        {editable ? (
          <Button
            type="button"
            variant="outline"
            className="shrink-0 rounded-full whitespace-nowrap"
            disabled={running}
            onClick={() => void start()}
          >
            <ScanSearch aria-hidden className="size-4" />
            {running ? t('running') : t('run')}
          </Button>
        ) : null}
      </div>
      <p className="text-xs leading-relaxed text-muted">{t('lead')}</p>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {running ? (
        <div className="flex items-center gap-4">
          <ResearchOrbit examined={request.data?.progress.examined ?? 0} active />
          <p className="text-sm text-muted" aria-live="polite">
            {t('runningLead')}
          </p>
        </div>
      ) : request.data?.status === 'failed' ? (
        <Alert tone="error">{t('failed')}</Alert>
      ) : request.data?.status === 'completed' && shownId ? (
        <DraftScoreBoard requestId={shownId} />
      ) : null}
      {request.data?.status === 'completed' ? (
        findings.length === 0 ? (
          <p className="text-sm text-st-accepted">{t('clean')}</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {findings.map((f) => (
              <li
                key={f.seq}
                className={cn(
                  'flex flex-col gap-2 rounded-xl border bg-background p-3',
                  f.resolution !== 'open' && 'opacity-60',
                )}
              >
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5',
                      f.category === 'baseline_conflict'
                        ? 'bg-danger/10 text-danger'
                        : 'bg-st-waiver/12 text-st-waiver',
                    )}
                  >
                    {tc(f.category)}
                  </span>
                  <span className="rounded-full bg-surface-2 px-2 py-0.5 text-muted">
                    {f.source === 'system' ? t('bySystem') : t('byAi')}
                  </span>
                  <span className="font-mono text-muted">{f.location}</span>
                  {f.resolution !== 'open' ? (
                    <span className="text-muted">{t(`resolution.${f.resolution}`)}</span>
                  ) : null}
                </div>
                <p className="text-sm leading-relaxed text-foreground">{f.message}</p>
                {f.citations.length > 0 ? (
                  <p className="font-mono text-[11px] text-muted">
                    {f.citations.map((c) => c.ref).join(' · ')}
                  </p>
                ) : null}
                {f.resolution === 'open' && editable ? (
                  <div className="flex flex-wrap gap-2">
                    {f.suggestedGround ? (
                      <Button
                        type="button"
                        size="sm"
                        className="rounded-full"
                        onClick={() => void addFrom(f)}
                      >
                        <Plus aria-hidden className="size-3.5" />
                        {t('addGround', { citation: f.suggestedGround })}
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="rounded-full"
                      onClick={() => void dismiss(f)}
                    >
                      <X aria-hidden className="size-3.5" />
                      {t('dismiss')}
                    </Button>
                  </div>
                ) : f.resolution === 'applied' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-st-accepted">
                    <Check aria-hidden className="size-3.5" />
                    {t('applied')}
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        )
      ) : null}
      {open.length > 0 ? <p className="text-xs text-muted">{t('notBlocking', { n: open.length })}</p> : null}
    </section>
  )
}
