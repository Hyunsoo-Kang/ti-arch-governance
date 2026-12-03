'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Alert } from '@/shared/ui/field'
import { Pagination } from '@/shared/ui/pagination'
import { type LoadingState } from '@/shared/ui/motion/loading-button'
import { RollingNumber } from '@/shared/ui/motion/rolling-number'
import { SpringCheckbox } from '@/shared/ui/motion/spring-checkbox'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { LoadingStatus, SkeletonRows } from '@/shared/ui/skeleton'
import { TargetRow } from './target-row'
import { TargetsActionBar } from './targets-action-bar'
import {
  type Entry,
  optionsBySystem,
  PAGE_SIZE,
  pendingRows,
  type Row,
  signature,
  targetInput,
} from './targets-model'
import { StartFlow } from './start-flow'
import { complianceQueries } from '../../queries'
import { ClearFiltersButton, EmptyState } from '@/shared/ui/empty-state'

type Campaign = Schemas['CampaignDto']
type StartResult = Schemas['StartResultDto']

interface Flow {
  mode: 'start' | 'add'
  systems: { id: string; name: string }[]
  result: StartResult | null
  error: string | null
}

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

/** 진행 중 회차: 평가가 생긴 대상은 잠그고, 새로 고른 시스템은 더하는 즉시 평가가 생긴다 */
export function CampaignTargets({
  campaign,
  templateLabel,
  divisionName,
  onChanged,
}: {
  campaign: Campaign
  templateLabel: string
  divisionName: (code: string) => string
  onChanged: () => void
}) {
  const t = useTranslations('compliance.campaigns.targets')
  const problem = useProblemMessage()
  const editable = campaign.canManage && campaign.status !== 'closed'
  const isDraft = campaign.status === 'draft'
  const targetOf = new Map(campaign.targets.map((target) => [target.systemId, target]))

  const options = useQuery({ ...complianceQueries.targetOptions(campaign.id), enabled: editable })
  const optionOf = optionsBySystem(options.data)
  const entries: Entry[] = [
    ...campaign.targets.map((target) => ({
      id: target.systemId,
      name: target.systemName,
      division: optionOf.get(target.systemId)?.division ?? null,
    })),
    ...(editable ? (options.data?.systems ?? []) : [])
      .filter((sys) => !targetOf.has(sys.systemId) && sys.active)
      .map((sys) => ({ id: sys.systemId, name: sys.systemName, division: sys.division })),
  ]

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
  /** 진행 중 회차의 기존 대상은 뺄 수 없고, 평가가 생겼으면 담당은 평가 화면에서 바꾼다 */
  const fixedSelection = (id: string) => !editable || (!isDraft && targetOf.has(id))
  const lockedAssignees = (id: string) => !editable || Boolean(targetOf.get(id)?.assessmentCode)

  const [q, setQ] = useState('')
  const term = q.trim().toLowerCase()
  const visible = term ? entries.filter((e) => e.name.toLowerCase().includes(term)) : entries
  const [page, setPage] = useState(1)
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const shownPage = Math.min(page, pageCount)
  const pageRows = visible.slice((shownPage - 1) * PAGE_SIZE, shownPage * PAGE_SIZE)
  const selectable = visible.filter((e) => !fixedSelection(e.id))
  const selectedRows = entries
    .filter((e) => rowOf(e.id).selected)
    .map((e) => ({ systemId: e.id, ...rowOf(e.id) }))
  const allOn = selectable.length > 0 && selectable.every((e) => rowOf(e.id).selected)
  const someOn = selectable.some((e) => rowOf(e.id).selected)

  const savedSig = signature(campaign.targets)
  const pending = pendingRows(isDraft, selectedRows, targetOf)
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
            targets: targetInput(selectedRows),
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
              targets: targetInput(pending),
            },
          }),
        ),
    )

  const loading = editable && options.isPending
  const loadError = options.error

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
            <span className="text-xs font-bold text-muted" aria-live="polite">
              {t.rich('selected', {
                n: selectedRows.length,
                num: () => (
                  <span className="text-foreground">
                    <RollingNumber value={selectedRows.length} />
                  </span>
                ),
              })}
            </span>
          ) : null}
          <div className="w-full sm:w-60">
            <SpringyInput
              size="sm"
              label={t('search')}
              value={q}
              onChange={(event) => {
                setQ(event.target.value)
                setPage(1)
              }}
              trailing={<Search aria-hidden className="size-4 text-muted" />}
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-background lg:overflow-visible">
        <table className="w-full min-w-[640px] table-fixed text-[13px]">
          <caption className="sr-only">{t('caption')}</caption>
          <thead className="border-b bg-surface text-left text-xs text-muted">
            <tr className="h-11">
              <th scope="col" className="w-12 px-4 py-2.5">
                {editable ? (
                  <SpringCheckbox
                    label={t('selectAll')}
                    checked={allOn}
                    indeterminate={someOn}
                    disabled={selectable.length === 0 || loading}
                    onCheckedChange={(next) => {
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
              pageRows.map((entry, index) => (
                <TargetRow
                  key={entry.id}
                  entry={entry}
                  index={index}
                  row={rowOf(entry.id)}
                  target={targetOf.get(entry.id)}
                  option={optionOf.get(entry.id)}
                  editable={editable}
                  fixedSelection={fixedSelection(entry.id)}
                  lockedAssignees={lockedAssignees(entry.id)}
                  divisionName={divisionName}
                  onChange={(patch) => setRow(entry.id, patch)}
                />
              ))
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
          <EmptyState title={t('empty')} />
        ) : visible.length === 0 ? (
          <EmptyState
            variant="filtered"
            title={t('noMatch')}
            action={
              <ClearFiltersButton
                onClick={() => {
                  setQ('')
                  setPage(1)
                }}
              />
            }
          />
        ) : null}
      </div>
      {!loading && pageCount > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted tabular-nums">
            {t('range', {
              total: visible.length,
              from: (shownPage - 1) * PAGE_SIZE + 1,
              to: Math.min(shownPage * PAGE_SIZE, visible.length),
            })}
          </span>
          <Pagination page={shownPage} pageCount={pageCount} onChange={setPage} />
        </div>
      ) : null}

      {error ? <Alert tone="error">{error}</Alert> : null}

      {editable ? (
        <TargetsActionBar
          isDraft={isDraft}
          dirty={dirty}
          missing={missing}
          targetCount={campaign.targets.length}
          remaining={remaining.length}
          pending={pending.length}
          state={state}
          onSave={() => void save()}
          onStart={() => void start()}
          onAdd={() => void add()}
        />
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
