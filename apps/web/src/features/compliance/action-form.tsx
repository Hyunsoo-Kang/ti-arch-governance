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

type Action = Schemas['ActionDto']

/** data-model ComplianceAction.title·body */
const TITLE_MAX = 120
const BODY_MAX = 5_000

/** 관련 항목 후보: 보이는(최신) 버전에서 미준수로 판정된 항목 */
export interface ActionItemOption {
  key: string
  question: string
}

interface Draft {
  title: string
  body: string
  itemKeys: string[]
  assigneeId: string
  dueOn: string
}

/** 오늘(KST) `YYYY-MM-DD` — 기한 입력의 최솟값 */
const todayKst = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date())

function draftOf(action: Action | null, preset: string[]): Draft {
  if (action)
    return {
      title: action.title,
      body: action.body,
      itemKeys: action.itemKeys,
      assigneeId: action.assignee.id,
      dueOn: action.dueOn,
    }
  return { title: '', body: '', itemKeys: preset, assigneeId: '', dueOn: '' }
}

/**
 * 시정 조치 만들기·고치기(006 FR-034): 제목(120자)·내용(5,000자)·관련 항목(미준수 판정 항목 1개 이상)·
 * 조치 담당자(그 부문 아키텍트·수행팀)·기한(필수).
 */
export function ActionFormDialog({
  code,
  systemId,
  action,
  items,
  presetKeys = [],
  open,
  onOpenChange,
  onDone,
}: {
  code: string
  systemId: string
  /** 있으면 고치기 */
  action: Action | null
  items: ActionItemOption[]
  /** 새로 만들 때 미리 고를 항목 */
  presetKeys?: string[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone: (saved: Action) => void
}) {
  const t = useTranslations('compliance.actions.form')
  const problem = useProblemMessage()
  const [draft, setDraft] = useState<Draft>(() => draftOf(action, presetKeys))
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const options = useQuery({
    queryKey: ['cmp-assignee-options', systemId],
    enabled: open,
    queryFn: () =>
      unwrap(api.GET('/api/v1/compliance/assignee-options', { params: { query: { systemId: [systemId] } } })),
  })
  const option = options.data?.find((o) => o.systemId === systemId) ?? options.data?.[0]
  const architects = option?.architects ?? []
  const delivery = (option?.delivery ?? []).filter((u) => !architects.some((a) => a.id === u.id))
  const known = [...architects, ...delivery].some((u) => u.id === draft.assigneeId)
  // 고치기에서 현재 담당자가 후보에 없을 수 있다(역할 변경 등) — 그대로 보이게 둔다
  const current = action && !known && action.assignee.id === draft.assigneeId ? action.assignee : null
  // 이미 고른 항목 중 지금은 미준수가 아닌 항목도 고치기에서는 보인다
  const shownItems = [
    ...items,
    ...draft.itemKeys.filter((k) => !items.some((i) => i.key === k)).map((key) => ({ key, question: '' })),
  ]
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const ready =
    draft.title.trim().length > 0 &&
    draft.itemKeys.length > 0 &&
    draft.assigneeId.length > 0 &&
    draft.dueOn.length > 0

  async function submit() {
    setState('loading')
    setError(null)
    setFieldErrors({})
    const body = {
      title: draft.title.trim(),
      body: draft.body,
      itemKeys: draft.itemKeys,
      assigneeId: draft.assigneeId,
      dueOn: draft.dueOn,
    }
    try {
      const saved = await unwrap(
        action
          ? api.PATCH('/api/v1/compliance/assessments/{code}/actions/{no}', {
              params: { path: { code, no: action.no } },
              body,
            })
          : api.POST('/api/v1/compliance/assessments/{code}/actions', { params: { path: { code } }, body }),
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
            <div>
              <Dialog.Title className="text-lg font-black text-brand">
                {action ? t('editTitle', { no: action.no }) : t('newTitle')}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {t('lead')}
              </Dialog.Description>
            </div>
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
            <legend className="mb-1 text-sm font-black text-brand">{t('items')}</legend>
            <p className="mb-2 text-xs text-muted">{t('itemsHint')}</p>
            {shownItems.length === 0 ? (
              <p className="text-xs font-bold text-danger">{t('noItems')}</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {shownItems.map((item) => {
                  const on = draft.itemKeys.includes(item.key)
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={on}
                      title={item.question || undefined}
                      onClick={() =>
                        set(
                          'itemKeys',
                          on ? draft.itemKeys.filter((k) => k !== item.key) : [...draft.itemKeys, item.key],
                        )
                      }
                      className={cn(
                        'inline-flex h-8 max-w-72 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors',
                        on
                          ? 'border-st-rejected bg-st-rejected text-white'
                          : 'bg-background hover:bg-surface-2',
                      )}
                    >
                      <span className="font-mono">{item.key}</span>
                      {item.question ? <span className="truncate font-medium">{item.question}</span> : null}
                    </button>
                  )
                })}
              </div>
            )}
            {fieldErrors['itemKeys'] ? (
              <span className="mt-1 block text-xs font-bold text-danger">{fieldErrors['itemKeys']}</span>
            ) : null}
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
                disabled={options.isPending}
                aria-invalid={fieldErrors['assigneeId'] ? true : undefined}
                className="h-10 rounded-xl border bg-background px-3 text-sm font-normal text-foreground focus:border-primary focus:outline-none"
              >
                <option value="">{t('pickAssignee')}</option>
                {current ? <option value={current.id}>{current.name}</option> : null}
                {architects.length > 0 ? (
                  <optgroup label={t('architects')}>
                    {architects.map((u) => (
                      <option key={u.id} value={u.id} disabled={!u.active}>
                        {u.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {delivery.length > 0 ? (
                  <optgroup label={t('delivery')}>
                    {delivery.map((u) => (
                      <option key={u.id} value={u.id} disabled={!u.active}>
                        {u.name}
                      </option>
                    ))}
                  </optgroup>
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
                required
                min={action ? undefined : todayKst()}
                value={draft.dueOn}
                aria-invalid={fieldErrors['dueOn'] ? true : undefined}
                onChange={(event) => set('dueOn', event.target.value)}
                className="h-10 rounded-xl border bg-background px-3 text-sm font-normal text-foreground focus:border-primary focus:outline-none"
              />
              {fieldErrors['dueOn'] ? (
                <span className="text-xs font-bold text-danger">{fieldErrors['dueOn']}</span>
              ) : null}
            </label>
          </div>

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
              successLabel={action ? t('save') : t('submit')}
              disabled={!ready}
              onClick={() => void submit()}
            >
              {action ? t('save') : t('submit')}
            </LoadingButton>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
