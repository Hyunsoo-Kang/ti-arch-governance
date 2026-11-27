'use client'

import type { Schemas } from '@tig/api-client'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Asterisk,
  BookMarked,
  ListChecks,
  Paperclip,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { type GroundPick, ReviewGroundsPicker } from '../review-grounds-picker'
import { Toggle } from './toggle'

type Version = Schemas['ChecklistVersionDto']

interface DraftItem {
  key: string
  no?: number
  question: string
  guide: string
  required: boolean
  evidenceRequired: boolean
  grounds: GroundPick[]
  groundChanged: boolean
}

let seq = 0
const newKey = () => `n${++seq}`

function draftOf(version: Version | null): DraftItem[] {
  return (version?.items ?? []).map((item) => ({
    key: `i${item.no}`,
    no: item.no,
    question: item.question,
    guide: item.guide ?? '',
    required: item.required,
    evidenceRequired: item.evidenceRequired,
    grounds: item.grounds.map((g) => ({
      code: g.code,
      versionNo: g.versionNo,
      ...(g.itemNo ? { itemNo: g.itemNo } : {}),
      label: g.label,
      title: g.title,
      retired: g.retired,
    })),
    groundChanged: item.groundChanged ?? false,
  }))
}

const signature = (items: DraftItem[]) =>
  JSON.stringify(
    items.map(({ no, question, guide, required, evidenceRequired, grounds }) => ({
      no,
      question: question.trim(),
      guide: guide.trim(),
      required,
      evidenceRequired,
      grounds: grounds.map((g) => g.label),
    })),
  )

const input =
  'w-full rounded-lg border bg-background px-3 text-[13px] outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60'

/** 체크리스트 템플릿 편집기(005 FR-004): 고치면 새 버전으로 발행한다. 지운 번호는 다시 쓰지 않는다 */
export function ChecklistEditor({
  gateId,
  initial,
  canEdit,
  onPublished,
}: {
  gateId: string
  initial: Version | null
  canEdit: boolean
  onPublished: (version: Version) => void
}) {
  const t = useTranslations('reviews.admin')
  const problem = useProblemMessage()
  const [items, setItems] = useState(() => draftOf(initial))
  const [base, setBase] = useState(() => signature(draftOf(initial)))
  const [open, setOpen] = useState<string | null>(null)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const dirty = signature(items) !== base
  const valid = items.length > 0 && items.length <= 50 && items.every((i) => i.question.trim().length > 0)

  const update = (key: string, patch: Partial<DraftItem>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)))
  const move = (index: number, step: number) =>
    setItems((list) => {
      const next = [...list]
      const [item] = next.splice(index, 1)
      if (item) next.splice(index + step, 0, item)
      return next
    })

  async function publish() {
    setState('loading')
    setError(null)
    try {
      const version = await unwrap(
        api.POST('/api/v1/review-gates/{gateId}/checklist', {
          params: { path: { gateId } },
          body: {
            items: items.map((i) => ({
              ...(i.no ? { no: i.no } : {}),
              question: i.question.trim(),
              guide: i.guide.trim() || null,
              required: i.required,
              evidenceRequired: i.evidenceRequired,
              grounds: i.grounds.map((g) => ({
                code: g.code,
                versionNo: g.versionNo,
                ...(g.itemNo ? { itemNo: g.itemNo } : {}),
              })),
            })),
          },
        }),
      )
      const next = draftOf(version)
      setItems(next)
      setBase(signature(next))
      setState('success')
      setNotice(t('published', { n: version.versionNo }))
      onPublished(version)
      window.setTimeout(() => setState('idle'), 1200)
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  const stats = [
    { key: 'items', icon: ListChecks, n: items.length, of: 50, tone: 'bg-primary' },
    {
      key: 'requiredCount',
      icon: Asterisk,
      n: items.filter((i) => i.required).length,
      of: items.length,
      tone: 'bg-link',
    },
    {
      key: 'evidenceCount',
      icon: Paperclip,
      n: items.filter((i) => i.evidenceRequired).length,
      of: items.length,
      tone: 'bg-st-review',
    },
    {
      key: 'groundedCount',
      icon: BookMarked,
      n: items.filter((i) => i.grounds.length > 0).length,
      of: items.length,
      tone: 'bg-st-accepted',
    },
  ] as const

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map(({ key, icon: Icon, n, of, tone }) => (
          <div key={key} className="rounded-2xl border bg-background p-3">
            <dt className="flex items-center gap-1.5 text-[11px] font-bold text-muted">
              <Icon aria-hidden className="size-3.5" />
              {t(`stat.${key}`)}
            </dt>
            <dd className="mt-1 flex items-baseline gap-1">
              <span
                key={n}
                className="text-2xl font-black text-foreground tabular-nums animate-in fade-in slide-in-from-bottom-1"
              >
                {n}
              </span>
              <span className="text-xs text-muted tabular-nums">/ {of}</span>
            </dd>
            <div aria-hidden className="mt-2 h-1 overflow-hidden rounded-full bg-surface-2">
              <span
                className={cn('block h-full rounded-full transition-[width] duration-500 ease-out', tone)}
                style={{ width: `${of === 0 ? 0 : (n / of) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </dl>
      <ol className="flex flex-col gap-2">
        {items.map((item, index) => {
          const expanded = open === item.key
          return (
            <li
              key={item.key}
              className={cn(
                'group relative overflow-hidden rounded-2xl border bg-background p-3 pl-4 transition-all duration-300 animate-in fade-in slide-in-from-bottom-1',
                'before:absolute before:inset-y-0 before:left-0 before:w-1 before:transition-colors',
                item.required ? 'before:bg-primary' : 'before:bg-surface-2',
                expanded && 'border-primary/40 shadow-card',
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    'mt-1.5 grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-1.5 font-mono text-[11px] font-black',
                    item.no ? 'bg-primary/10 text-brand' : 'bg-st-review/15 text-st-review',
                  )}
                >
                  {item.no ?? <Sparkles aria-hidden className="size-3" />}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <input
                    aria-label={`${index + 1}. ${t('question')}`}
                    placeholder={t('question')}
                    maxLength={500}
                    disabled={!canEdit}
                    value={item.question}
                    onFocus={() => setOpen(item.key)}
                    onChange={(event) => update(item.key, { question: event.target.value })}
                    className={cn(input, 'h-9 font-bold', !item.question.trim() && 'border-st-needs/60')}
                  />
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
                    <label className="inline-flex items-center gap-1.5">
                      <Toggle
                        on={item.required}
                        label={`${index + 1}. ${t('required')}`}
                        disabled={!canEdit}
                        onChange={(required) => update(item.key, { required })}
                      />
                      {t('required')}
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <Toggle
                        on={item.evidenceRequired}
                        label={`${index + 1}. ${t('evidenceRequired')}`}
                        disabled={!canEdit}
                        onChange={(evidenceRequired) => update(item.key, { evidenceRequired })}
                      />
                      {t('evidenceRequired')}
                    </label>
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setOpen(expanded ? null : item.key)}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold hover:bg-surface-2 hover:text-foreground"
                    >
                      {t('groundsCount', { n: item.grounds.length })}
                    </button>
                    {item.groundChanged ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-st-needs/14 px-2 py-0.5 font-bold text-st-needs">
                        <AlertTriangle aria-hidden className="size-3" />
                        {t('groundChanged')}
                      </span>
                    ) : null}
                  </div>
                  {expanded ? (
                    <div className="flex flex-col gap-3 border-t pt-3 animate-in fade-in slide-in-from-top-1">
                      <textarea
                        rows={2}
                        aria-label={`${index + 1}. ${t('guide')}`}
                        placeholder={t('guide')}
                        maxLength={1000}
                        disabled={!canEdit}
                        value={item.guide}
                        onChange={(event) => update(item.key, { guide: event.target.value })}
                        className={cn(input, 'resize-y py-2 leading-relaxed')}
                      />
                      <ReviewGroundsPicker
                        headingId={`item-grounds-${item.key}`}
                        hint={null}
                        max={10}
                        value={item.grounds}
                        disabled={!canEdit}
                        onChange={(grounds) => update(item.key, { grounds, groundChanged: false })}
                      />
                    </div>
                  ) : null}
                </div>
                {canEdit ? (
                  <span className="flex shrink-0 items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                    <button
                      type="button"
                      aria-label={t('moveItemUp', { n: index + 1 })}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                      className="grid size-7 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground disabled:opacity-30"
                    >
                      <ArrowUp aria-hidden className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={t('moveItemDown', { n: index + 1 })}
                      disabled={index === items.length - 1}
                      onClick={() => move(index, 1)}
                      className="grid size-7 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground disabled:opacity-30"
                    >
                      <ArrowDown aria-hidden className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={t('removeItem', { n: item.no ?? index + 1 })}
                      onClick={() => setItems((list) => list.filter((i) => i.key !== item.key))}
                      className="grid size-7 place-items-center rounded-full text-muted hover:bg-danger/10 hover:text-danger"
                    >
                      <Trash2 aria-hidden className="size-3.5" />
                    </button>
                  </span>
                ) : null}
              </div>
            </li>
          )
        })}
      </ol>
      {canEdit && items.length < 50 ? (
        <button
          type="button"
          onClick={() => {
            const key = newKey()
            setItems((list) => [
              ...list,
              {
                key,
                question: '',
                guide: '',
                required: true,
                evidenceRequired: false,
                grounds: [],
                groundChanged: false,
              },
            ])
            setOpen(key)
          }}
          className="flex items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed p-3 text-sm font-black text-muted transition-colors hover:border-primary/50 hover:text-brand"
        >
          <Plus aria-hidden className="size-4" />
          {t('addItem')}
        </button>
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      {canEdit ? (
        <PublishBar
          dirty={dirty}
          state={state}
          disabled={!dirty || !valid}
          next={(initial?.versionNo ?? 0) + 1}
          notice={dirty ? null : notice}
          onPublish={() => void publish()}
        />
      ) : null}
    </div>
  )
}

/** 발행 막대: 바뀐 게 있으면 떠오르고, 다음 버전 번호를 보여 준다 */
export function PublishBar({
  dirty,
  state,
  disabled,
  next,
  notice,
  onPublish,
}: {
  dirty: boolean
  state: LoadingState
  disabled: boolean
  next: number
  notice: string | null
  onPublish: () => void
}) {
  const t = useTranslations('reviews.admin')
  return (
    <div
      className={cn(
        'z-10 flex items-center gap-3 rounded-2xl border p-3 pl-4 backdrop-blur transition-all duration-500',
        dirty ? 'sticky bottom-4 border-primary/40 bg-surface/95 shadow-card' : 'bg-surface/70',
      )}
    >
      <span className="relative flex size-2.5">
        {dirty ? (
          <span className="absolute inset-0 rounded-full bg-st-review motion-safe:animate-ping" />
        ) : null}
        <span className={cn('relative size-2.5 rounded-full', dirty ? 'bg-st-review' : 'bg-st-accepted')} />
      </span>
      <span className="min-w-0 flex-1 text-xs font-bold text-muted">
        {dirty ? t('unpublished') : (notice ?? t('upToDate'))}
      </span>
      <div className="w-44">
        <LoadingButton
          type="button"
          state={state}
          successLabel={t('publishing')}
          disabled={disabled}
          onClick={onPublish}
        >
          {t('publishAs', { n: next })}
        </LoadingButton>
      </div>
    </div>
  )
}
