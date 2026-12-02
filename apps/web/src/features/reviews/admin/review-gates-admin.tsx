'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { ArrowLeft, ArrowRight, ClipboardCheck, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type CSSProperties, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { Skeleton } from '@/shared/ui/skeleton'
import { ApprovalLineEditor } from './approval-line-editor'
import { ChecklistEditor } from './checklist-editor'
import { GateRoute } from './gate-route'
import { Toggle } from './toggle'

type Gate = Schemas['GateDto']
type Tab = 'checklist' | 'line'
const TABS = [
  { key: 'checklist', icon: ClipboardCheck },
  { key: 'line', icon: Users },
] as const

/** 리뷰 게이트 관리(005 US7): 왼쪽 게이트 노선, 오른쪽 고른 게이트의 체크리스트·결재선 틀 */
export function ReviewGatesAdmin({
  initial,
  canManage,
  canEditTemplates,
  initialGateId,
}: {
  initial: Gate[]
  canManage: boolean
  canEditTemplates: boolean
  /** 할 일 링크(`?gate=`)로 들어오면 그 게이트를 먼저 고른다 */
  initialGateId?: string
}) {
  const t = useTranslations('reviews.admin')
  const problem = useProblemMessage()
  const queryClient = useQueryClient()
  const gates = useQuery({
    queryKey: ['review-gates'],
    initialData: initial,
    queryFn: () => unwrap(api.GET('/api/v1/review-gates')),
  })
  const list = gates.data
  const [selectedId, setSelectedId] = useState<string | null>(
    (initialGateId && initial.some((g) => g.id === initialGateId) ? initialGateId : null) ??
      initial[0]?.id ??
      null,
  )
  const [tab, setTab] = useState<Tab>('checklist')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const selected = list.find((g) => g.id === selectedId) ?? null

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await work()
      await queryClient.invalidateQueries({ queryKey: ['review-gates'] })
      return true
    } catch (cause) {
      setError(problem(cause))
      return false
    } finally {
      setBusy(false)
    }
  }

  const checklist = useQuery({
    queryKey: ['review-gate-checklist', selectedId, selected?.checklistVersionNo],
    enabled: selectedId !== null,
    queryFn: async () => {
      if (!selected?.checklistVersionNo) return null
      return unwrap(
        api.GET('/api/v1/review-gates/{gateId}/checklist', { params: { path: { gateId: selected.id } } }),
      )
    },
  })
  const line = useQuery({
    queryKey: ['review-gate-line', selectedId, selected?.approvalLineVersionNo],
    enabled: selectedId !== null,
    queryFn: async () => {
      if (!selected?.approvalLineVersionNo) return null
      return unwrap(
        api.GET('/api/v1/review-gates/{gateId}/approval-line', { params: { path: { gateId: selected.id } } }),
      )
    },
  })
  const reorder = (gateIds: string[]) => {
    // 화면을 먼저 바꾸고 서버에 보낸다
    queryClient.setQueryData<Gate[]>(['review-gates'], (old) =>
      gateIds.flatMap((id) => old?.find((g) => g.id === id) ?? []),
    )
    void run(() => unwrap(api.PUT('/api/v1/review-gates/order', { body: { gateIds } })))
  }
  const patchGate = (
    gateId: string,
    body: { name?: string; description?: string | null; skippable?: boolean; active?: boolean },
  ) => run(() => unwrap(api.PATCH('/api/v1/review-gates/{gateId}', { params: { path: { gateId } }, body })))
  const index = list.findIndex((g) => g.id === selectedId)
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['review-gates'] })

  return (
    <div className="flex flex-col gap-8">
      <GateRoute
        gates={list}
        selectedId={selectedId}
        canManage={canManage}
        busy={busy}
        onSelect={setSelectedId}
        onReorder={reorder}
        onCreate={(name) =>
          run(async () => {
            const created = await unwrap(api.POST('/api/v1/review-gates', { body: { name } }))
            setSelectedId(created.id)
          })
        }
      />
      {error ? <Alert tone="error">{error}</Alert> : null}

      {selected ? (
        <section
          key={selected.id}
          aria-labelledby="gate-panel"
          style={
            {
              '--notch': `calc(24px + ${(index + 0.5) / (list.length + (canManage ? 1 : 0))} * (100% - 48px) - 8px)`,
            } as CSSProperties
          }
          className="relative flex min-w-0 flex-col gap-6 rounded-3xl border bg-surface p-6 shadow-card animate-in fade-in slide-in-from-bottom-2 before:absolute before:-top-2 before:transition-[left] before:duration-500 before:left-[var(--notch)] before:size-4 before:rotate-45 before:border-t before:border-l before:border-border before:bg-surface"
        >
          <GateHeader
            gate={selected}
            index={index}
            total={list.length}
            canManage={canManage}
            busy={busy}
            onSave={(patch) => patchGate(selected.id, patch)}
            onMove={(step) => {
              const ids = list.map((g) => g.id).filter((id) => id !== selected.id)
              ids.splice(index + step, 0, selected.id)
              reorder(ids)
            }}
          />

          <div
            role="tablist"
            aria-label={t('templates')}
            className="relative flex w-fit rounded-full bg-surface-2 p-1"
          >
            <span
              aria-hidden
              className={cn(
                'absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full bg-background shadow transition-transform duration-300 ease-[cubic-bezier(.34,1.56,.64,1)]',
                tab === 'line' ? 'translate-x-full' : 'translate-x-0',
              )}
            />
            {TABS.map(({ key, icon: Icon }) => {
              const n = key === 'checklist' ? selected.checklistVersionNo : selected.approvalLineVersionNo
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  onClick={() => setTab(key)}
                  className={cn(
                    'relative z-10 inline-flex h-9 w-40 items-center justify-center gap-1.5 rounded-full text-sm font-black transition-colors',
                    tab === key ? 'text-brand' : 'text-muted hover:text-foreground',
                  )}
                >
                  <Icon aria-hidden className="size-4" />
                  {key === 'checklist' ? t('checklist') : t('line')}
                  <span className="font-mono text-[11px] font-bold text-muted">
                    {n ? t('version', { n }) : '—'}
                  </span>
                </button>
              )
            })}
          </div>

          <div role="tabpanel" className="min-w-0">
            {tab === 'checklist' ? (
              checklist.isPending ? (
                <PanelSkeleton />
              ) : (
                <ChecklistEditor
                  key={`${selected.id}-${checklist.data?.versionNo ?? 0}`}
                  gateId={selected.id}
                  initial={checklist.data ?? null}
                  canEdit={canEditTemplates}
                  onPublished={refresh}
                />
              )
            ) : line.isPending ? (
              <PanelSkeleton />
            ) : (
              <ApprovalLineEditor
                key={`${selected.id}-${line.data?.versionNo ?? 0}`}
                gateId={selected.id}
                initial={line.data ?? null}
                canEdit={canEditTemplates}
                onPublished={refresh}
              />
            )}
          </div>
        </section>
      ) : (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted">{t('select')}</p>
      )}
    </div>
  )
}

function PanelSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-16 rounded-2xl" />
      ))}
    </div>
  )
}

/** 게이트 머리: 번호 배지, 이름·설명(관리자는 그 자리에서 고친다), 사용·건너뜀 스위치와 순서 옮기기 */
function GateHeader({
  gate,
  index,
  total,
  canManage,
  busy,
  onSave,
  onMove,
}: {
  gate: Gate
  index: number
  total: number
  canManage: boolean
  busy: boolean
  onSave: (patch: {
    name?: string
    description?: string | null
    skippable?: boolean
    active?: boolean
  }) => Promise<boolean>
  onMove: (step: number) => void
}) {
  const t = useTranslations('reviews.admin')
  const [name, setName] = useState(gate.name)
  const [description, setDescription] = useState(gate.description ?? '')
  const field =
    'w-full rounded-lg border border-transparent bg-transparent px-2 outline-none transition-colors hover:border-surface-2 focus-visible:border-primary focus-visible:bg-background disabled:hover:border-transparent'
  return (
    <div className="flex flex-wrap items-start gap-4">
      <span
        aria-hidden
        className={cn(
          'grid size-14 shrink-0 place-items-center rounded-2xl text-2xl font-black text-white shadow-card',
          gate.active ? 'bg-[linear-gradient(135deg,#0f2a86,#2a63d8)]' : 'bg-muted/60',
        )}
      >
        {index + 1}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <input
          id="gate-panel"
          aria-label={t('gateName')}
          disabled={!canManage}
          maxLength={40}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => {
            if (name.trim() && name.trim() !== gate.name) void onSave({ name: name.trim() })
            else setName(gate.name)
          }}
          className={cn(field, 'h-10 text-2xl font-black text-brand')}
        />
        <input
          aria-label={t('description')}
          placeholder={canManage ? t('descriptionPlaceholder') : ''}
          disabled={!canManage}
          maxLength={500}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          onBlur={() => {
            if (description.trim() !== (gate.description ?? ''))
              void onSave({ description: description.trim() || null })
          }}
          className={cn(field, 'h-8 text-sm text-muted')}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex h-9 items-center gap-2 rounded-full border bg-background px-3 text-xs font-bold text-muted">
          {t('active')}
          <Toggle
            on={gate.active}
            label={t('active')}
            disabled={!canManage || busy}
            onChange={(active) => void onSave({ active })}
          />
        </label>
        <label className="inline-flex h-9 items-center gap-2 rounded-full border bg-background px-3 text-xs font-bold text-muted">
          {t('skippable')}
          <Toggle
            on={gate.skippable}
            label={t('skippable')}
            disabled={!canManage || busy}
            onChange={(skippable) => void onSave({ skippable })}
          />
        </label>
        {canManage ? (
          <span className="inline-flex h-9 items-center rounded-full border bg-background p-0.5">
            <button
              type="button"
              aria-label={t('moveUp', { name: gate.name })}
              disabled={index === 0 || busy}
              onClick={() => onMove(-1)}
              className="grid size-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground disabled:opacity-30"
            >
              <ArrowLeft aria-hidden className="size-4" />
            </button>
            <button
              type="button"
              aria-label={t('moveDown', { name: gate.name })}
              disabled={index === total - 1 || busy}
              onClick={() => onMove(1)}
              className="grid size-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground disabled:opacity-30"
            >
              <ArrowRight aria-hidden className="size-4" />
            </button>
          </span>
        ) : null}
      </div>
    </div>
  )
}
