'use client'

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import type { Schemas } from '@tig/api-client'
import {
  AlertTriangle,
  Asterisk,
  BookMarked,
  GripVertical,
  ListChecks,
  Paperclip,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { GroundPicker, type GroundPick } from './ground-picker'
import { Toggle } from './toggle'

type Version = Schemas['TemplateVersionDto']
export type Area = 'AA' | 'TA' | 'DA' | null
export const AREAS: readonly Area[] = [null, 'AA', 'TA', 'DA']
export const ITEMS_MAX = 50

export interface DraftItem {
  key: string
  no?: number
  question: string
  guide: string
  required: boolean
  evidenceRequired: boolean
  area: Area
  grounds: GroundPick[]
  groundChanged: boolean
}

let seq = 0
export const newKey = (prefix = 'n') => `${prefix}${++seq}`

export function itemsDraftOf(version: Version | null): DraftItem[] {
  return (version?.items ?? []).map((item) => ({
    key: `i${item.no}`,
    no: item.no,
    question: item.question,
    guide: item.guide ?? '',
    required: item.required,
    evidenceRequired: item.evidenceRequired,
    area: item.area,
    grounds: item.grounds.map((g) => ({
      code: g.code,
      versionNo: g.versionNo,
      ...(g.itemNo ? { itemNo: g.itemNo } : {}),
      label: g.label,
      title: g.title,
      retired: g.retired,
      latestVersionNo: g.latestVersionNo,
    })),
    groundChanged: item.groundChanged,
  }))
}

export const blankItem = (): DraftItem => ({
  key: newKey(),
  question: '',
  guide: '',
  required: true,
  evidenceRequired: false,
  area: null,
  grounds: [],
  groundChanged: false,
})

export const itemsSignature = (items: DraftItem[]) =>
  JSON.stringify(
    items.map(({ no, question, guide, required, evidenceRequired, area, grounds }) => ({
      no,
      question: question.trim(),
      guide: guide.trim(),
      required,
      evidenceRequired,
      area,
      grounds: grounds.map((g) => g.label),
    })),
  )

export const itemsValid = (items: DraftItem[]) =>
  items.length > 0 && items.length <= ITEMS_MAX && items.every((i) => i.question.trim().length > 0)

export function itemsInput(items: DraftItem[]): Schemas['TemplateItemInputDto'][] {
  return items.map((i) => ({
    ...(i.no ? { no: i.no } : {}),
    question: i.question.trim(),
    guide: i.guide.trim() || null,
    required: i.required,
    evidenceRequired: i.evidenceRequired,
    area: i.area,
    grounds: i.grounds.map((g) => ({
      code: g.code,
      versionNo: g.versionNo,
      ...(g.itemNo ? { itemNo: g.itemNo } : {}),
    })),
  }))
}

const input =
  'w-full rounded-lg border bg-background px-3 text-[13px] outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60'

/**
 * 평가 항목 편집기(T076): 손잡이를 끌어(또는 Space + ↑↓) 순서를 바꾸고, 필수·증빙·영역·근거를 정한다.
 * 지운 번호는 다시 쓰지 않는다(서버 규칙). 위쪽 통계 막대가 고칠 때마다 움직인다.
 */
export function ItemsEditor({
  items,
  disabled,
  onChange,
}: {
  items: DraftItem[]
  disabled: boolean
  onChange: (next: DraftItem[]) => void
}) {
  const t = useTranslations('compliance.admin.items')
  const dndId = useId()
  const [open, setOpen] = useState<string | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const update = (key: string, patch: Partial<DraftItem>) =>
    onChange(items.map((i) => (i.key === key ? { ...i, ...patch } : i)))
  function onDragEnd(event: DragEndEvent) {
    const from = items.findIndex((i) => i.key === event.active.id)
    const to = items.findIndex((i) => i.key === event.over?.id)
    if (from < 0 || to < 0 || from === to) return
    onChange(arrayMove(items, from, to))
  }

  const stats = [
    { key: 'items', icon: ListChecks, n: items.length, of: ITEMS_MAX, tone: 'bg-primary' },
    {
      key: 'required',
      icon: Asterisk,
      n: items.filter((i) => i.required).length,
      of: items.length,
      tone: 'bg-link',
    },
    {
      key: 'evidence',
      icon: Paperclip,
      n: items.filter((i) => i.evidenceRequired).length,
      of: items.length,
      tone: 'bg-st-review',
    },
    {
      key: 'grounded',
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
      {disabled ? null : <p className="text-xs text-muted">{t('dragHint')}</p>}
      <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={items.map((i) => i.key)} strategy={verticalListSortingStrategy}>
          <ol className="flex flex-col gap-2">
            {items.map((item, index) => (
              <ItemRow
                key={item.key}
                item={item}
                index={index}
                disabled={disabled}
                expanded={open === item.key}
                onToggle={(next) => setOpen(next ? item.key : null)}
                onChange={(patch) => update(item.key, patch)}
                onRemove={() => onChange(items.filter((i) => i.key !== item.key))}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      {items.length === 0 ? <p className="text-xs text-st-needs">{t('empty')}</p> : null}
      {!disabled && items.length < ITEMS_MAX ? (
        <button
          type="button"
          onClick={() => {
            const item = blankItem()
            onChange([...items, item])
            setOpen(item.key)
          }}
          className="flex items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed p-3 text-sm font-black text-muted transition-colors hover:border-primary/50 hover:text-brand"
        >
          <Plus aria-hidden className="size-4" />
          {t('add')}
        </button>
      ) : null}
    </div>
  )
}

function ItemRow({
  item,
  index,
  disabled,
  expanded,
  onToggle,
  onChange,
  onRemove,
}: {
  item: DraftItem
  index: number
  disabled: boolean
  expanded: boolean
  onToggle: (open: boolean) => void
  onChange: (patch: Partial<DraftItem>) => void
  onRemove: () => void
}) {
  const t = useTranslations('compliance.admin.items')
  const ta = useTranslations('compliance.admin')
  const n = item.no ?? index + 1
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.key,
    disabled,
  })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined, transition }}
      className={cn(
        'group relative overflow-hidden rounded-2xl border bg-background p-3 pl-4 transition-[border-color,box-shadow] duration-300 animate-in fade-in slide-in-from-bottom-1',
        'before:absolute before:inset-y-0 before:left-0 before:w-1 before:transition-colors',
        item.required ? 'before:bg-primary' : 'before:bg-surface-2',
        expanded && 'border-primary/40 shadow-card',
        isDragging && 'z-10 scale-[1.01] shadow-card ring-2 ring-primary/30',
        item.groundChanged && 'border-st-needs/50',
      )}
    >
      <div className="flex items-start gap-2">
        {disabled ? null : (
          <button
            type="button"
            aria-label={t('drag', { n })}
            className="mt-1 grid size-7 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted hover:bg-surface-2 active:cursor-grabbing"
            {...attributes}
            {...listeners}
          >
            <GripVertical aria-hidden className="size-4" />
          </button>
        )}
        <span
          className={cn(
            'mt-1.5 grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-1.5 font-mono text-[11px] font-black',
            item.no ? 'bg-primary/10 text-brand' : 'bg-st-review/15 text-st-review',
          )}
          title={item.no ? undefined : t('new')}
        >
          {item.no ? `K-${item.no}` : <Sparkles aria-label={t('new')} className="size-3" />}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <input
            aria-label={`${n}. ${t('question')}`}
            placeholder={t('question')}
            maxLength={500}
            disabled={disabled}
            value={item.question}
            onFocus={() => onToggle(true)}
            onChange={(event) => onChange({ question: event.target.value })}
            className={cn(input, 'h-9 font-bold', !item.question.trim() && 'border-st-needs/60')}
          />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
            <label className="inline-flex items-center gap-1.5">
              <Toggle
                on={item.required}
                label={`${n}. ${t('required')}`}
                disabled={disabled}
                onChange={(required) => onChange({ required })}
              />
              {t('required')}
            </label>
            <label className="inline-flex items-center gap-1.5">
              <Toggle
                on={item.evidenceRequired}
                label={`${n}. ${t('evidenceRequired')}`}
                disabled={disabled}
                onChange={(evidenceRequired) => onChange({ evidenceRequired })}
              />
              {t('evidenceRequired')}
            </label>
            <AreaRadio
              label={t('areaFor', { n })}
              value={item.area}
              anyLabel={t('anyArea')}
              disabled={disabled}
              onChange={(area) => onChange({ area })}
            />
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => onToggle(!expanded)}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold hover:bg-surface-2 hover:text-foreground"
            >
              <BookMarked aria-hidden className="size-3.5" />
              {t('groundsCount', { n: item.grounds.length })}
            </button>
            {item.groundChanged ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-st-needs/14 px-2 py-0.5 font-bold text-st-needs">
                <AlertTriangle aria-hidden className="size-3" />
                {ta('groundChanged')}
              </span>
            ) : null}
          </div>
          {expanded ? (
            <div className="flex flex-col gap-3 border-t pt-3 animate-in fade-in slide-in-from-top-1">
              <textarea
                rows={2}
                aria-label={`${n}. ${t('guide')}`}
                placeholder={t('guide')}
                maxLength={1000}
                disabled={disabled}
                value={item.guide}
                onChange={(event) => onChange({ guide: event.target.value })}
                className={cn(input, 'resize-y py-2 leading-relaxed')}
              />
              <GroundPicker
                headingId={`cmp-item-grounds-${item.key}`}
                value={item.grounds}
                disabled={disabled}
                onChange={(grounds) => onChange({ grounds, groundChanged: false })}
              />
            </div>
          ) : null}
        </div>
        {disabled ? null : (
          <button
            type="button"
            aria-label={t('remove', { n })}
            onClick={onRemove}
            className="grid size-7 shrink-0 place-items-center rounded-full text-muted opacity-60 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-danger/10 hover:text-danger"
          >
            <Trash2 aria-hidden className="size-3.5" />
          </button>
        )}
      </div>
    </li>
  )
}

/** 영역 고르기(영역 무관·AA·TA·DA): 결재선 편집기와 같은 알약 라디오 */
export function AreaRadio({
  label,
  value,
  anyLabel,
  disabled,
  onChange,
}: {
  label: string
  value: Area
  anyLabel: string
  disabled: boolean
  onChange: (area: Area) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-surface-2 p-0.5">
      {AREAS.map((area) => {
        const on = value === area
        return (
          <button
            key={area ?? 'any'}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(area)}
            className={cn(
              'h-6 rounded-full px-2.5 text-[11px] font-black transition-all duration-200 disabled:cursor-not-allowed',
              on ? 'bg-background text-brand shadow' : 'text-muted hover:text-foreground',
            )}
          >
            {area ?? anyLabel}
          </button>
        )
      })}
    </div>
  )
}

/**
 * 등급 기준값(50~100%, 천분율로 저장): 반원 계기판 바늘이 값을 따라 튀어 움직인다.
 * 실제 조작은 아래 범위 입력(키보드 ←→)이 맡고, 계기판은 장식이다.
 */
export function ThresholdGauge({
  value,
  disabled,
  onChange,
}: {
  value: number
  disabled: boolean
  onChange: (perMille: number) => void
}) {
  const t = useTranslations('compliance.admin.threshold')
  const id = useId()
  const percent = value / 10
  // 50% → 왼쪽 끝, 100% → 오른쪽 끝
  const ratio = (percent - 50) / 50
  const angle = -90 + ratio * 180
  const R = 54
  const arc = Math.PI * R
  return (
    <div className="flex flex-wrap items-center gap-5 rounded-2xl border bg-background p-4">
      <svg aria-hidden viewBox="0 0 140 82" className="h-20 w-36 shrink-0">
        <path
          d={`M 16 74 A ${R} ${R} 0 0 1 124 74`}
          fill="none"
          strokeWidth={10}
          className="stroke-surface-2"
          strokeLinecap="round"
        />
        <path
          d={`M 16 74 A ${R} ${R} 0 0 1 124 74`}
          fill="none"
          strokeWidth={10}
          strokeLinecap="round"
          className="stroke-primary transition-[stroke-dashoffset] duration-500 ease-[cubic-bezier(.34,1.56,.64,1)]"
          style={{ strokeDasharray: arc, strokeDashoffset: arc * (1 - ratio) }}
        />
        <g
          className="transition-transform duration-500 ease-[cubic-bezier(.34,1.56,.64,1)]"
          style={{ transform: `rotate(${angle}deg)`, transformOrigin: '70px 74px' }}
        >
          <line
            x1={70}
            y1={74}
            x2={70}
            y2={30}
            strokeWidth={3}
            strokeLinecap="round"
            className="stroke-foreground"
          />
        </g>
        <circle cx={70} cy={74} r={5} className="fill-foreground" />
      </svg>
      <div className="flex min-w-48 flex-1 flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={id} className="text-sm font-black text-brand">
            {t('label')}
          </label>
          <span key={percent} className="text-3xl font-black text-foreground tabular-nums m-value-roll">
            {t('value', { value: percent })}
          </span>
        </div>
        <input
          id={id}
          type="range"
          min={50}
          max={100}
          step={1}
          disabled={disabled}
          value={percent}
          aria-valuetext={t('gauge', { value: percent })}
          onChange={(event) => onChange(Math.round(Number(event.target.value) * 10))}
          className="w-full accent-[var(--primary)] disabled:opacity-60"
        />
        <p className="text-xs leading-relaxed text-muted">{t('hint')}</p>
      </div>
    </div>
  )
}
