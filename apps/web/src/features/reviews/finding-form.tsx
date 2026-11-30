'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { MarkdownField } from '@/shared/review/markdown-field'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { SEVERITY_TONE } from './review-badges'
import { type GroundPick, ReviewGroundsPicker } from './review-grounds-picker'

type Finding = Schemas['FindingDto']
type Severity = Finding['severity']
type ChecklistItem = Schemas['ChecklistItemDto']

const TITLE_MAX = 120
const BODY_MAX = 5_000
const SEVERITIES: readonly Severity[] = ['high', 'medium', 'low']

/** 새 지적사항에 미리 채울 값(기준선 어긋남 후보 → 지적사항, FR-024) */
export interface FindingPrefill {
  title: string
  severity: Severity
  grounds: GroundPick[]
}

interface Draft {
  title: string
  body: string
  severity: Severity
  assigneeId: string
  dueOn: string
  grounds: GroundPick[]
  checklistItemNos: number[]
}

function draftOf(finding: Finding | null, prefill: FindingPrefill | null, ownerId: string): Draft {
  if (finding)
    return {
      title: finding.title,
      body: finding.body,
      severity: finding.severity,
      assigneeId: finding.assignee.id,
      dueOn: finding.dueOn ?? '',
      grounds: finding.grounds.map((g) => ({
        code: g.code,
        versionNo: g.versionNo,
        ...(g.itemNo ? { itemNo: g.itemNo } : {}),
        label: g.label,
        title: g.title,
        retired: g.retired,
      })),
      checklistItemNos: finding.checklistItemNos,
    }
  return {
    title: prefill?.title ?? '',
    body: '',
    severity: prefill?.severity ?? 'medium',
    assigneeId: ownerId,
    dueOn: '',
    grounds: prefill?.grounds ?? [],
    checklistItemNos: [],
  }
}

/**
 * 지적사항 만들기·고치기(005 FR-022): 제목·내용·심각도·근거(승인 버전 고정)·관련 체크리스트 항목·조치 담당자(기본값 리뷰 담당자)·기한.
 */
export function FindingFormDialog({
  code,
  systemId,
  ownerId,
  items,
  finding,
  prefill,
  open,
  onOpenChange,
  onDone,
}: {
  code: string
  systemId: string
  ownerId: string
  items: ChecklistItem[]
  /** 있으면 고치기 */
  finding: Finding | null
  prefill: FindingPrefill | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone: (saved: Finding) => void
}) {
  const t = useTranslations('reviews.findings.form')
  const ts = useTranslations('reviews.severity')
  const problem = useProblemMessage()
  const [draft, setDraft] = useState<Draft>(() => draftOf(finding, prefill, ownerId))
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const assignees = useQuery({
    queryKey: ['finding-assignees', code],
    enabled: open,
    queryFn: () =>
      unwrap(api.GET('/api/v1/reviews/{code}/finding-assignees', { params: { path: { code } } })),
  })
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const ready = draft.title.trim().length > 0 && draft.assigneeId.length > 0

  async function submit() {
    setState('loading')
    setError(null)
    setFieldErrors({})
    const body = {
      title: draft.title.trim(),
      body: draft.body,
      severity: draft.severity,
      assigneeId: draft.assigneeId,
      dueOn: draft.dueOn || null,
      grounds: draft.grounds.map((g) => ({
        code: g.code,
        versionNo: g.versionNo,
        ...(g.itemNo ? { itemNo: g.itemNo } : {}),
      })),
      checklistItemNos: draft.checklistItemNos,
    }
    try {
      const saved = await unwrap(
        finding
          ? api.PATCH('/api/v1/reviews/{code}/findings/{no}', {
              params: { path: { code, no: finding.no } },
              body,
            })
          : api.POST('/api/v1/reviews/{code}/findings', { params: { path: { code } }, body }),
      )
      setState('success')
      window.setTimeout(() => {
        setState('idle')
        onDone(saved)
      }, 400)
    } catch (cause) {
      setState('idle')
      if (cause instanceof ApiError && cause.code === 'validation')
        setFieldErrors(
          Object.fromEntries((cause.problem?.errors ?? []).map((e) => [e.field, e.message] as const)),
        )
      setError(problem(cause))
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[92dvh] w-[calc(100%-32px)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="text-lg font-black text-brand">
              {finding ? `F-${finding.no} · ${t('title')}` : t('title')}
            </Dialog.Title>
            <Dialog.Description className="sr-only">{t('title')}</Dialog.Description>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('cancel')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>

          <SpringyInput
            label={t('titleLabel')}
            value={draft.title}
            maxLength={TITLE_MAX}
            error={fieldErrors['title']}
            onChange={(event) => set('title', event.target.value)}
          />

          <fieldset>
            <legend className="mb-2 text-sm font-black text-brand">{t('severity')}</legend>
            <div role="radiogroup" aria-label={t('severity')} className="flex gap-2">
              {SEVERITIES.map((s) => {
                const on = draft.severity === s
                return (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => set('severity', s)}
                    className={cn(
                      'h-9 rounded-full border px-4 text-sm font-bold transition-all',
                      on
                        ? cn(SEVERITY_TONE[s], 'border-current scale-105')
                        : 'bg-background hover:bg-surface-2',
                    )}
                  >
                    {ts(s)}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <MarkdownField
            label={t('body')}
            value={draft.body}
            maxLength={BODY_MAX}
            rows={5}
            error={fieldErrors['body']}
            onChange={(value) => set('body', value)}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm font-black text-brand">
              {t('assignee')}
              <select
                value={draft.assigneeId}
                onChange={(event) => set('assigneeId', event.target.value)}
                disabled={assignees.isPending}
                className="h-10 rounded-xl border bg-background px-3 text-sm font-normal text-foreground focus:border-primary focus:outline-none"
              >
                {(assignees.data ?? []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                    {u.id === ownerId ? ` · ${t('owner')}` : ''}
                  </option>
                ))}
                {assignees.data && !assignees.data.some((u) => u.id === draft.assigneeId) ? (
                  <option value="">{t('pickAssignee')}</option>
                ) : null}
              </select>
              {fieldErrors['assigneeId'] ? (
                <span className="text-xs font-bold text-danger">{fieldErrors['assigneeId']}</span>
              ) : null}
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-black text-brand">
              {t('dueOn')}
              <input
                type="date"
                value={draft.dueOn}
                onChange={(event) => set('dueOn', event.target.value)}
                className="h-10 rounded-xl border bg-background px-3 text-sm font-normal text-foreground focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <ReviewGroundsPicker
            systemId={systemId}
            value={draft.grounds}
            disabled={false}
            max={10}
            headingId="finding-grounds"
            hint={null}
            onChange={(grounds) => set('grounds', grounds)}
          />

          {items.length > 0 ? (
            <fieldset>
              <legend className="mb-2 text-sm font-black text-brand">{t('items')}</legend>
              <div className="flex flex-wrap gap-1.5">
                {items.map((item) => {
                  const on = draft.checklistItemNos.includes(item.no)
                  return (
                    <button
                      key={item.no}
                      type="button"
                      aria-pressed={on}
                      title={item.question}
                      onClick={() =>
                        set(
                          'checklistItemNos',
                          on
                            ? draft.checklistItemNos.filter((n) => n !== item.no)
                            : [...draft.checklistItemNos, item.no].sort((a, b) => a - b),
                        )
                      }
                      className={cn(
                        'inline-flex h-8 max-w-64 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors',
                        on ? 'border-primary bg-primary text-white' : 'bg-background hover:bg-surface-2',
                      )}
                    >
                      <span className="tabular-nums">#{item.no}</span>
                      <span className="truncate font-medium">{item.question}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>
          ) : null}

          {error ? <Alert tone="error">{error}</Alert> : null}
          <div className="flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button type="button" variant="ghost">
                {t('cancel')}
              </Button>
            </Dialog.Close>
            <LoadingButton
              type="button"
              state={state}
              successLabel={finding ? t('save') : t('submit')}
              disabled={!ready}
              onClick={() => void submit()}
            >
              {finding ? t('save') : t('submit')}
            </LoadingButton>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
