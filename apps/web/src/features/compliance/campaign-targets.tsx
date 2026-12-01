'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { AlertTriangle, Play, Rocket, Search, UserX } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { LoadingStatus, SkeletonRows } from '@/shared/ui/skeleton'
import { PersonSelect } from './campaigns/person-select'
import { StartFlow } from './campaigns/start-flow'

type Campaign = Schemas['CampaignDto']
type Option = Schemas['AssigneeOptionDto']
type StartResult = Schemas['StartResultDto']

interface Row {
  selected: boolean
  assessorId: string | null
  selfCheckerId: string | null
}

interface Entry {
  id: string
  name: string
  division: string | null
}

interface Flow {
  mode: 'start' | 'add'
  systems: { id: string; name: string }[]
  result: StartResult | null
  error: string | null
}

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

/** 부문 시스템 전부(사용 중인 것만). 시스템 목록 API는 100개씩이라 끝까지 넘긴다 */
async function divisionSystems(divisionCodes: readonly string[]): Promise<Entry[]> {
  const out: Entry[] = []
  for (let page = 1; page <= 50; page++) {
    const res = await unwrap(api.GET('/api/v1/systems', { params: { query: { page, limit: 100 } } }))
    for (const s of res.items)
      if (s.active && divisionCodes.includes(s.division.code))
        out.push({ id: s.id, name: s.name, division: s.division.code })
    if (res.items.length === 0 || page * res.limit >= res.total) break
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'ko'))
}

/** 담당 후보·기본값(서버는 한 번에 200개까지) */
async function assigneeOptions(ids: readonly string[]): Promise<Option[]> {
  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100))
  const parts = await Promise.all(
    chunks.map((systemId) =>
      unwrap(api.GET('/api/v1/compliance/assignee-options', { params: { query: { systemId } } })),
    ),
  )
  return parts.flat()
}

const signature = (rows: { systemId: string; assessorId: string | null; selfCheckerId: string | null }[]) =>
  JSON.stringify(
    [...rows]
      .sort((a, b) => a.systemId.localeCompare(b.systemId))
      .map((r) => [r.systemId, r.assessorId, r.selfCheckerId]),
  )

/**
 * 회차 대상 배정 표(T028, FR-005·FR-006):
 * - 대상 부문 시스템을 한꺼번에 고르고, 행마다 평가 담당(부문 아키텍트)·자가 점검 담당(부문 수행팀)을 정한다(기본값 있음).
 * - 준비 중: 저장하면 대상 목록을 통째로 바꾼다 → "회차 시작"으로 평가를 만든다.
 * - 진행 중: 이미 평가가 생긴 대상은 잠그고, 새로 고른 시스템은 더하는 즉시 평가가 생긴다.
 */
export function CampaignTargets({
  campaign,
  templateLabel,
  divisionName,
  onChanged,
}: {
  campaign: Campaign
  /** 시작 애니메이션 출발 마디에 쓸 평가표 이름 */
  templateLabel: string
  divisionName: (code: string) => string
  onChanged: () => void
}) {
  const t = useTranslations('compliance.campaigns.targets')
  const problem = useProblemMessage()
  const editable = campaign.canManage && campaign.status !== 'closed'
  const isDraft = campaign.status === 'draft'
  const targetOf = new Map(campaign.targets.map((target) => [target.systemId, target]))

  const systems = useQuery({
    queryKey: ['cmp-division-systems', campaign.divisionCodes],
    enabled: editable,
    staleTime: 60_000,
    queryFn: () => divisionSystems(campaign.divisionCodes),
  })
  // 대상(사용 중지됐어도) + 부문 시스템
  const entries: Entry[] = [
    ...campaign.targets.map((target) => ({
      id: target.systemId,
      name: target.systemName,
      division: systems.data?.find((s) => s.id === target.systemId)?.division ?? null,
    })),
    ...(editable ? (systems.data ?? []) : []).filter((s) => !targetOf.has(s.id)),
  ]
  const ids = entries.map((e) => e.id)
  const options = useQuery({
    queryKey: ['cmp-assignee-options', ids],
    enabled: editable && systems.isSuccess && ids.length > 0,
    staleTime: 60_000,
    queryFn: () => assigneeOptions(ids),
  })
  const optionOf = new Map((options.data ?? []).map((o) => [o.systemId, o]))

  const [draft, setDraft] = useState<Record<string, Row>>(() =>
    Object.fromEntries(
      campaign.targets.map((target) => [
        target.systemId,
        { selected: true, assessorId: target.assessorId, selfCheckerId: target.selfCheckerId },
      ]),
    ),
  )
  const rowOf = (id: string): Row =>
    draft[id] ?? {
      selected: false,
      assessorId: optionOf.get(id)?.defaultAssessorId ?? null,
      selfCheckerId: optionOf.get(id)?.defaultSelfCheckerId ?? null,
    }
  const setRow = (id: string, patch: Partial<Row>) =>
    setDraft((current) => ({ ...current, [id]: { ...rowOf(id), ...current[id], ...patch } }))
  /** 진행 중 회차의 기존 대상은 뺄 수 없고, 평가가 생겼으면 담당도 여기서 못 바꾼다(평가 화면에서 바꾼다) */
  const fixedSelection = (id: string) => !editable || (!isDraft && targetOf.has(id))
  const lockedAssignees = (id: string) => !editable || Boolean(targetOf.get(id)?.assessmentCode)

  const [q, setQ] = useState('')
  const term = q.trim().toLowerCase()
  const visible = term ? entries.filter((e) => e.name.toLowerCase().includes(term)) : entries
  const selectable = visible.filter((e) => !fixedSelection(e.id))
  const selectedRows = entries
    .filter((e) => rowOf(e.id).selected)
    .map((e) => ({ systemId: e.id, ...rowOf(e.id) }))
  const allOn = selectable.length > 0 && selectable.every((e) => rowOf(e.id).selected)
  const someOn = selectable.some((e) => rowOf(e.id).selected)
  const headRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (headRef.current) headRef.current.indeterminate = someOn && !allOn
  }, [someOn, allOn])

  // 준비 중: 고른 행 전체가 저장 대상. 진행 중: 새로 고른 행과 아직 평가가 없는 대상 중 담당을 바꾼 행
  const savedSig = signature(campaign.targets)
  const pending = isDraft
    ? selectedRows
    : selectedRows.filter((r) => {
        const target = targetOf.get(r.systemId)
        if (!target) return true
        if (target.assessmentCode) return false
        return target.assessorId !== r.assessorId || target.selfCheckerId !== r.selfCheckerId
      })
  const dirty = isDraft ? signature(selectedRows) !== savedSig : pending.length > 0
  const missing = pending.filter((r) => !r.assessorId).length
  const remaining = campaign.targets.filter((target) => !target.assessmentCode)

  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [flow, setFlow] = useState<Flow | null>(null)

  async function save() {
    setState('loading')
    setError(null)
    try {
      await unwrap(
        api.PATCH('/api/v1/compliance/campaigns/{id}', {
          params: { path: { id: campaign.id } },
          body: {
            targets: selectedRows.map((r) => ({
              systemId: r.systemId,
              assessorId: r.assessorId ?? '',
              selfCheckerId: r.selfCheckerId,
            })),
          },
        }),
      )
      setState('success')
      window.setTimeout(() => {
        setState('idle')
        onChanged()
      }, 700)
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  async function launch(mode: Flow['mode'], flowSystems: Flow['systems'], call: () => Promise<StartResult>) {
    setError(null)
    setFlow({ mode, systems: flowSystems, result: null, error: null })
    try {
      // 너무 빨리 끝나도 흐름이 보이게 잠깐 머문다
      const [result] = await Promise.all([call(), wait(900)])
      setFlow((f) => (f ? { ...f, result } : f))
    } catch (cause) {
      setFlow((f) => (f ? { ...f, error: problem(cause) } : f))
    }
  }

  const nameOf = (id: string) => entries.find((e) => e.id === id)?.name ?? id
  const start = () =>
    launch(
      'start',
      remaining.map((target) => ({ id: target.systemId, name: target.systemName })),
      () =>
        unwrap(
          api.POST('/api/v1/compliance/campaigns/{id}/start', { params: { path: { id: campaign.id } } }),
        ),
    )
  const add = () =>
    launch(
      'add',
      pending.map((r) => ({ id: r.systemId, name: nameOf(r.systemId) })),
      () =>
        unwrap(
          api.POST('/api/v1/compliance/campaigns/{id}/targets', {
            params: { path: { id: campaign.id } },
            body: {
              targets: pending.map((r) => ({
                systemId: r.systemId,
                assessorId: r.assessorId ?? '',
                selfCheckerId: r.selfCheckerId,
              })),
            },
          }),
        ),
    )

  const loading = editable && (systems.isPending || (ids.length > 0 && options.isPending))
  const loadError = systems.error ?? options.error

  return (
    <section aria-labelledby="campaign-targets" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id="campaign-targets" className="text-lg font-black text-brand">
            {t('title')}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            {editable && !isDraft ? t('leadOpen') : t('lead')}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {editable ? (
            <span
              key={selectedRows.length}
              className="text-xs font-bold text-muted tabular-nums animate-in fade-in slide-in-from-bottom-1"
              aria-live="polite"
            >
              {t('selected', { n: selectedRows.length })}
            </span>
          ) : null}
          <div className="w-full sm:w-60">
            <SpringyInput
              size="sm"
              label={t('search')}
              value={q}
              onChange={(event) => setQ(event.target.value)}
              trailing={<Search aria-hidden className="size-4 text-muted" />}
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-background">
        <table className="w-full min-w-[640px] table-fixed text-[13px]">
          <caption className="sr-only">{t('caption')}</caption>
          <thead className="border-b bg-surface text-left text-xs text-muted">
            <tr className="h-11">
              <th scope="col" className="w-12 px-4 py-2.5">
                {editable ? (
                  <input
                    ref={headRef}
                    type="checkbox"
                    aria-label={t('selectAll')}
                    className="size-4 accent-[var(--primary)]"
                    checked={allOn}
                    disabled={selectable.length === 0 || loading}
                    onChange={() => {
                      const next = !allOn
                      setDraft((current) => {
                        const copy = { ...current }
                        for (const e of selectable)
                          copy[e.id] = { ...rowOf(e.id), ...current[e.id], selected: next }
                        return copy
                      })
                    }}
                  />
                ) : null}
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                {t('col.system')}
              </th>
              <th scope="col" className="w-48 px-3 py-2.5 font-medium">
                {t('col.assessor')}
              </th>
              <th scope="col" className="w-52 px-3 py-2.5 font-medium">
                {t('col.selfChecker')}
              </th>
              <th scope="col" className="w-32 px-4 py-2.5 text-right font-medium">
                {t('col.assessment')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading ? (
              <SkeletonRows
                rows={Math.max(3, Math.min(campaign.targets.length, 8))}
                columns={[
                  { kind: 'icon' },
                  'title',
                  { kind: 'pill', widths: ['w-[150px]', 'w-[128px]'] },
                  { kind: 'pill', widths: ['w-[160px]', 'w-[138px]'] },
                  { kind: 'code', className: 'text-right' },
                ]}
              />
            ) : (
              visible.map((entry, index) => {
                const row = rowOf(entry.id)
                const target = targetOf.get(entry.id)
                const option = optionOf.get(entry.id)
                const locked = lockedAssignees(entry.id)
                const isNew = editable && row.selected && !target
                return (
                  <tr
                    key={entry.id}
                    className={cn(
                      'relative h-14 transition-colors duration-300',
                      row.selected ? 'bg-primary/[0.04]' : 'hover:bg-surface',
                    )}
                    style={{ animationDelay: `${Math.min(index, 20) * 20}ms` }}
                  >
                    <td className="relative px-4 py-2">
                      <span
                        aria-hidden
                        className={cn(
                          'absolute inset-y-1 left-0 w-1 rounded-r-full transition-all duration-300',
                          row.selected ? (isNew ? 'bg-st-review' : 'bg-primary') : 'bg-transparent',
                        )}
                      />
                      {editable ? (
                        <input
                          type="checkbox"
                          aria-label={t('selectRow', { name: entry.name })}
                          className="size-4 accent-[var(--primary)]"
                          checked={row.selected}
                          disabled={fixedSelection(entry.id)}
                          onChange={(event) => setRow(entry.id, { selected: event.target.checked })}
                        />
                      ) : null}
                    </td>
                    <td className="px-4 py-2">
                      <span className="block truncate font-bold text-foreground">{entry.name}</span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                        {(entry.division ?? option?.division) ? (
                          <span>{divisionName(entry.division ?? option?.division ?? '')}</span>
                        ) : null}
                        {option && !option.active ? (
                          <span className="font-bold text-st-needs">{t('inactiveSystem')}</span>
                        ) : null}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      {locked || !option ? (
                        <span className="block truncate font-semibold">
                          {target?.assessorName ?? (row.selected ? '—' : '')}
                        </span>
                      ) : option.architects.length === 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-danger">
                          <UserX aria-hidden className="size-3.5" />
                          {t('noArchitect')}
                        </span>
                      ) : (
                        <PersonSelect
                          label={t('assessorFor', { name: entry.name })}
                          value={row.assessorId}
                          options={option.architects}
                          placeholder={t('pickAssessor')}
                          inactiveLabel={t('inactiveUser')}
                          currentName={target?.assessorName}
                          invalid={row.selected && !row.assessorId}
                          disabled={!row.selected}
                          onChange={(assessorId) => setRow(entry.id, { assessorId })}
                        />
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {locked || !option ? (
                        <span className="block truncate text-muted">
                          {target ? (target.selfCheckerName ?? t('noSelfChecker')) : ''}
                        </span>
                      ) : (
                        <PersonSelect
                          label={t('selfCheckerFor', { name: entry.name })}
                          value={row.selfCheckerId}
                          options={option.delivery}
                          none={t('noSelfChecker')}
                          inactiveLabel={t('inactiveUser')}
                          currentName={target?.selfCheckerName}
                          disabled={!row.selected}
                          onChange={(selfCheckerId) => setRow(entry.id, { selfCheckerId })}
                        />
                      )}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {target?.assessmentCode ? (
                        <Link
                          href={`/compliance/${target.assessmentCode}`}
                          className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-1 font-mono text-[11px] font-black text-brand hover:bg-primary/20"
                        >
                          {target.assessmentCode}
                        </Link>
                      ) : (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
        {loading ? (
          <LoadingStatus label={t('loading')} />
        ) : loadError ? (
          <div className="px-4 py-6">
            <Alert tone="error">{problem(loadError)}</Alert>
          </div>
        ) : entries.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted">{t('empty')}</p>
        ) : visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted">{t('noMatch')}</p>
        ) : null}
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      {editable ? (
        <div
          className={cn(
            'z-10 flex flex-wrap items-center gap-3 rounded-2xl border p-3 pl-4 backdrop-blur transition-all duration-500',
            dirty ? 'sticky bottom-4 border-primary/40 bg-surface/95 shadow-card' : 'bg-surface/70',
          )}
        >
          <span className="relative flex size-2.5">
            {dirty ? (
              <span className="absolute inset-0 rounded-full bg-st-review motion-safe:animate-ping" />
            ) : null}
            <span
              className={cn('relative size-2.5 rounded-full', dirty ? 'bg-st-review' : 'bg-st-accepted')}
            />
          </span>
          <span className="min-w-0 flex-1 text-xs font-bold text-muted">
            {missing > 0 ? (
              <span className="inline-flex items-center gap-1 text-st-needs">
                <AlertTriangle aria-hidden className="size-3.5" />
                {t('missingAssessor', { n: missing })}
              </span>
            ) : dirty ? (
              t('unsaved')
            ) : isDraft && campaign.targets.length > 0 ? (
              t('startHint', { count: campaign.targets.length })
            ) : (
              t('upToDate')
            )}
          </span>
          {isDraft ? (
            <>
              <div className="w-36">
                <LoadingButton
                  type="button"
                  state={state}
                  successLabel={t('saved')}
                  disabled={!dirty || missing > 0 || state !== 'idle'}
                  onClick={() => void save()}
                  className="h-10"
                >
                  {t('save')}
                </LoadingButton>
              </div>
              <Button
                type="button"
                className="h-10 rounded-full"
                disabled={dirty || campaign.targets.length === 0 || state !== 'idle'}
                title={
                  dirty
                    ? t('startNeedsSave')
                    : campaign.targets.length === 0
                      ? t('startNeedsTargets')
                      : undefined
                }
                onClick={() => void start()}
              >
                <Rocket aria-hidden className="size-4" />
                {t('start')}
              </Button>
            </>
          ) : (
            <>
              {remaining.length > 0 && !dirty ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 rounded-full"
                  onClick={() => void start()}
                >
                  <Play aria-hidden className="size-4" />
                  {t('createRemaining')}
                </Button>
              ) : null}
              <Button
                type="button"
                className="h-10 rounded-full"
                disabled={!dirty || missing > 0}
                onClick={() => void add()}
              >
                <Rocket aria-hidden className="size-4" />
                {t('add', { n: pending.length })}
              </Button>
            </>
          )}
        </div>
      ) : null}

      {flow ? (
        <StartFlow
          open
          mode={flow.mode}
          templateLabel={templateLabel}
          systems={flow.systems}
          result={flow.result}
          error={flow.error}
          onClose={() => {
            setFlow(null)
            onChanged()
          }}
        />
      ) : null}
    </section>
  )
}
