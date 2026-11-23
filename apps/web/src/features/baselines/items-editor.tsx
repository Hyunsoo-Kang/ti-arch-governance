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
import { ChevronDown, ChevronRight, GripVertical, Link2, Plus, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { LEVEL_META, LEVELS, type Level, LevelBadge } from './level-badge'
import { type CategoryOption, CategoryPicker, templateOf } from '@/shared/ui/category-picker'
import { type CustomSpec, SpecFields } from './spec-fields'
import { TechnologyCombobox } from '@/shared/ui/technology-combobox'

type ItemView = Schemas['ItemDto']
type Relation = Schemas['TechnologyRelationDto']

/** 함께 정할 기술 제안(동작 기반·제공 대상이 유효 항목에 없을 때, FR-035) */
export interface Suggestion {
  id: string
  name: string
  kind: Relation['kind']
  versionNote: string | null
}

/** 편집기 안의 항목. key는 화면에서만 쓰는 식별자, no는 서버가 매긴 항목 번호다. */
export interface DraftItem {
  key: string
  no?: number
  technologyId: string
  technologyName: string
  categoryId: string
  minVersion: string
  maxVersion: string
  level: Level
  sunsetOn: string
  description: string
  replacementNo: number | null
  open: boolean
  /** 스펙 틀 칸 값(키 → 값) */
  specValues: Record<string, string>
  /** 자유 스펙 칸 */
  customSpecs: CustomSpec[]
  /** 기술 관계(화면 전용: 제안·대체 후보 정렬) */
  relations: Relation[]
}

/** 화면 상태 → 저장 스펙(빈 값과 현재 틀에 없는 칸은 뺀다) */
export function specsOf(item: DraftItem, categories: readonly CategoryOption[]) {
  const template = templateOf(categories, item.categoryId)
  return [
    ...template
      .filter((f) => (item.specValues[f.key] ?? '').trim())
      .map((f) => ({ key: f.key, value: (item.specValues[f.key] ?? '').trim() })),
    ...item.customSpecs
      .filter((c) => c.label.trim() && c.value.trim())
      .map((c) => ({ key: null, label: c.label.trim(), value: c.value.trim() })),
  ]
}

/** 저장된 항목 스펙 → 화면 상태 */
export function specStateOf(specs: ItemView['specs']): Pick<DraftItem, 'specValues' | 'customSpecs'> {
  return {
    specValues: Object.fromEntries(specs.filter((s) => s.key).map((s) => [s.key as string, s.value])),
    customSpecs: specs
      .filter((s) => !s.key)
      .map((s) => ({ id: crypto.randomUUID(), label: s.label, value: s.value })),
  }
}

export function newKey(): string {
  return crypto.randomUUID()
}

const REPLACEMENT_LEVELS: readonly Level[] = ['standard', 'allowed', 'assess']
const input =
  'h-9 w-full rounded-lg border bg-background px-3 text-[13px] focus:border-primary focus:outline-none disabled:opacity-60'

function Row({
  item,
  items,
  categories,
  disabled,
  flagged,
  overrides,
  origin,
  suggestions,
  onChange,
  onRemove,
  onSuggest,
}: {
  item: DraftItem
  items: DraftItem[]
  categories: CategoryOption[]
  disabled: boolean
  flagged: boolean
  overrides: ItemView['overrides']
  origin: ItemView['origin'] | null
  suggestions: Suggestion[]
  onChange: (next: DraftItem) => void
  onRemove: () => void
  onSuggest: (target: Suggestion) => void
}) {
  const t = useTranslations('baselines.editor.items')
  const tl = useTranslations('baselines.levels')
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.key,
    disabled,
  })
  const set = <K extends keyof DraftItem>(key: K, value: DraftItem[K]) => onChange({ ...item, [key]: value })
  // 후속 관계(다른 기술 → 이 기술 succeeds)가 있는 항목을 대체 후보 맨 앞에 둔다(FR-035)
  const successors = new Set(
    item.relations.filter((r) => r.kind === 'succeeds' && r.direction === 'in').map((r) => r.technology.id),
  )
  const replacements = items
    .filter(
      (other) => other.key !== item.key && other.no !== undefined && REPLACEMENT_LEVELS.includes(other.level),
    )
    .sort((a, b) => Number(successors.has(b.technologyId)) - Number(successors.has(a.technologyId)))
  const retiring = item.level === 'sunset' || item.level === 'prohibited'
  const label = item.no ? `#${item.no}` : t('newItem')
  return (
    <li
      ref={setNodeRef}
      id={item.no ? `item-${item.no}` : undefined}
      style={{ transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined, transition }}
      className={cn(
        'flex flex-col gap-2 rounded-xl border bg-background p-3',
        isDragging && 'relative z-10 shadow-card',
        flagged && 'border-danger/60',
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          aria-label={t('drag', { no: item.no ?? '' })}
          className="grid size-8 shrink-0 cursor-grab place-items-center rounded-md text-muted hover:bg-surface-2 disabled:cursor-default disabled:opacity-40"
          {...attributes}
          {...listeners}
        >
          <GripVertical aria-hidden className="size-4" />
        </button>
        <span className="w-12 shrink-0 font-mono text-xs font-bold text-muted">{label}</span>
        <TechnologyCombobox
          label={t('technology')}
          value={item.technologyId ? { id: item.technologyId, name: item.technologyName } : null}
          categories={categories}
          disabled={disabled}
          onChange={(pick) =>
            onChange({
              ...item,
              technologyId: pick.id,
              technologyName: pick.name,
              categoryId: item.categoryId || pick.defaultCategoryId,
              relations: pick.relations,
            })
          }
        />
        <CategoryPicker
          categories={categories}
          value={item.categoryId}
          disabled={disabled}
          onChange={(value) => set('categoryId', value)}
        />
        <SpringDropdown
          size="sm"
          label={t('level')}
          placeholder="—"
          value={item.level}
          disabled={disabled}
          options={LEVELS.map((level) => {
            const Icon = LEVEL_META[level].icon
            return {
              value: level,
              label: tl(level),
              adornment: <Icon aria-hidden className={cn('size-3.5', LEVEL_META[level].tone)} />,
            }
          })}
          onChange={(value) =>
            onChange({ ...item, level: value, sunsetOn: value === 'sunset' ? item.sunsetOn : '' })
          }
        />
        <button
          type="button"
          disabled={disabled}
          aria-label={item.no ? t('remove', { no: item.no }) : t('removeNew')}
          onClick={onRemove}
          className="ml-auto grid size-8 place-items-center rounded-md text-muted hover:bg-st-rejected/8 hover:text-st-rejected disabled:opacity-40"
        >
          <Trash2 aria-hidden strokeWidth={1.75} className="size-4" />
        </button>
      </div>
      <div className="flex flex-wrap items-end gap-2 pl-[5.5rem]">
        <label className="flex w-28 flex-col gap-1 text-xs text-muted">
          {t('minVersion')}
          <input
            className={input}
            value={item.minVersion}
            disabled={disabled}
            inputMode="decimal"
            maxLength={20}
            placeholder={t('versionPlaceholder')}
            onChange={(event) => set('minVersion', event.target.value)}
          />
        </label>
        <label className="flex w-28 flex-col gap-1 text-xs text-muted">
          {t('maxVersion')}
          <input
            className={input}
            value={item.maxVersion}
            disabled={disabled}
            inputMode="decimal"
            maxLength={20}
            onChange={(event) => set('maxVersion', event.target.value)}
          />
        </label>
        {item.level === 'sunset' ? (
          <label className="flex w-40 flex-col gap-1 text-xs text-muted">
            {t('sunsetOn')}
            <input
              type="date"
              className={input}
              value={item.sunsetOn}
              disabled={disabled}
              onChange={(event) => set('sunsetOn', event.target.value)}
            />
          </label>
        ) : null}
        {retiring ? (
          <SpringDropdown
            size="sm"
            label={t('replacement')}
            placeholder={t('replacementNone')}
            value={item.replacementNo ? String(item.replacementNo) : 'none'}
            disabled={disabled}
            options={[
              { value: 'none', label: t('replacementNone') },
              ...replacements.map((r) => ({
                value: String(r.no),
                label: `#${r.no} ${r.technologyName}${successors.has(r.technologyId) ? ` · ${t('successor')}` : ''}`,
              })),
            ]}
            onChange={(value) => set('replacementNo', value === 'none' ? null : Number(value))}
          />
        ) : null}
        <button
          type="button"
          onClick={() => set('open', !item.open)}
          className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-xs font-medium text-muted hover:bg-surface-2 hover:text-foreground"
        >
          <ChevronDown
            aria-hidden
            className={cn('size-3.5 transition-transform', item.open && 'rotate-180')}
          />
          {item.open ? t('hideDescription') : t('showDescription')}
        </button>
        {origin === 'added' ? (
          <span className="ml-auto rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-muted">
            {t('added')}
          </span>
        ) : null}
        {overrides ? (
          <span className="ml-auto inline-flex items-center gap-2 text-xs text-muted">
            {t('overridden')}
            <LevelBadge level={overrides.level} />
            {overrides.versionLabel}
          </span>
        ) : null}
      </div>
      {item.categoryId ? (
        <div className="pl-[5.5rem]">
          <SpecFields
            template={templateOf(categories, item.categoryId)}
            values={item.specValues}
            custom={item.customSpecs}
            disabled={disabled}
            onChange={(specValues, customSpecs) => onChange({ ...item, specValues, customSpecs })}
          />
        </div>
      ) : null}
      {suggestions.length > 0 && !disabled ? (
        <p className="flex flex-wrap items-center gap-2 pl-[5.5rem] text-xs text-muted">
          <Link2 aria-hidden className="size-3.5" />
          {t('suggest')}
          {suggestions.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSuggest(s)}
              title={s.versionNote ?? undefined}
              className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-2.5 py-1 font-medium text-primary hover:bg-primary/10"
            >
              <Plus aria-hidden className="size-3" />
              {t('suggestAdd', { name: s.name, kind: t(`relation.${s.kind}`) })}
            </button>
          ))}
        </p>
      ) : null}
      {item.open ? (
        <label className="flex flex-col gap-1 pl-[5.5rem] text-xs text-muted">
          {t('description')}
          <textarea
            rows={3}
            maxLength={2000}
            disabled={disabled}
            value={item.description}
            onChange={(event) => set('description', event.target.value)}
            className="w-full resize-y rounded-lg border bg-background px-3 py-2 text-[13px] leading-6 text-foreground focus:border-primary focus:outline-none"
          />
        </label>
      ) : null}
    </li>
  )
}

/** 상속 항목(기반 기준선에서 물려받음). 고칠 수 없고 "재정의"로 같은 기술 항목을 미리 채워 더한다. */
function InheritedRow({
  item,
  disabled,
  onOverride,
}: {
  item: ItemView
  disabled: boolean
  onOverride: () => void
}) {
  const t = useTranslations('baselines.editor.items')
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-[13px] text-muted md:grid md:grid-cols-[minmax(0,1fr)_7rem_7.5rem_auto]">
      <span className="min-w-0 truncate font-medium text-foreground/80">{item.technology.name}</span>
      <span className="tabular-nums">{item.versionLabel}</span>
      <span>
        <LevelBadge level={item.level} />
      </span>
      <Button
        type="button"
        variant="ghost"
        size="toolbar"
        className="ml-auto justify-self-end"
        aria-label={`${t('override')}: ${item.technology.name} ${item.versionLabel}`}
        disabled={disabled}
        onClick={onOverride}
      >
        {t('override')}
      </Button>
    </li>
  )
}

export function ItemsEditor({
  items,
  inherited,
  views,
  categories,
  disabled,
  flaggedNos,
  onChange,
}: {
  items: DraftItem[]
  inherited: ItemView[]
  views: ItemView[]
  categories: CategoryOption[]
  disabled: boolean
  flaggedNos: ReadonlySet<number>
  onChange: (items: DraftItem[]) => void
}) {
  const t = useTranslations('baselines.editor.items')
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const overridesOf = (no: number | undefined) =>
    no === undefined ? null : (views.find((v) => v.no === no && v.origin === 'overridden')?.overrides ?? null)
  const blank = (overrides: Partial<DraftItem> = {}): DraftItem => ({
    key: newKey(),
    technologyId: '',
    technologyName: '',
    categoryId: '',
    minVersion: '',
    maxVersion: '',
    level: 'standard',
    sunsetOn: '',
    description: '',
    replacementNo: null,
    open: false,
    specValues: {},
    customSpecs: [],
    relations: [],
    ...overrides,
  })

  // 유효 항목(자기 + 상속)에 있는 기술. 동작 기반·제공 대상이 여기 없으면 제안한다.
  const present = new Set([...items.map((i) => i.technologyId), ...inherited.map((i) => i.technology.id)])
  const suggestionsOf = (item: DraftItem): Suggestion[] =>
    item.level === 'prohibited' || item.level === 'sunset'
      ? []
      : item.relations
          .filter((r) => r.direction === 'out' && (r.kind === 'runs_on' || r.kind === 'provided_by'))
          .filter((r) => !present.has(r.technology.id))
          .map((r) => ({
            id: r.technology.id,
            name: r.technology.name,
            kind: r.kind,
            versionNote: r.versionNote,
          }))

  async function addSuggested(target: Suggestion) {
    const tech = await unwrap(
      api.GET('/api/v1/technologies/{id}', { params: { path: { id: target.id } } }),
    ).catch(() => null)
    onChange([
      ...items,
      blank({
        technologyId: target.id,
        technologyName: target.name,
        categoryId: tech?.defaultCategory.id ?? '',
        relations: tech?.relations ?? [],
      }),
    ])
  }

  function onDragEnd(event: DragEndEvent) {
    const from = items.findIndex((i) => i.key === event.active.id)
    const to = items.findIndex((i) => i.key === event.over?.id)
    if (from < 0 || to < 0 || from === to) return
    onChange(arrayMove(items, from, to))
  }

  return (
    <section className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-black text-brand">{t('label')}</p>
        <p className="mt-1 text-xs text-muted">{t('hint')}</p>
      </div>
      {inherited.length > 0 ? (
        <details open={items.length === 0} className="group overflow-hidden rounded-xl border bg-surface/50">
          <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5 text-[13px] hover:bg-surface [&::-webkit-details-marker]:hidden">
            <ChevronRight
              aria-hidden
              className="size-4 shrink-0 text-muted transition-transform group-open:rotate-90"
            />
            <span className="font-bold text-foreground">
              {t('inheritedSummary', { count: inherited.length })}
            </span>
            <span className="font-mono text-xs text-muted">{inherited[0]?.citation.split(' #')[0]}</span>
            <span className="ml-auto hidden text-xs text-muted md:inline">{t('inheritedHint')}</span>
          </summary>
          <ul aria-label={t('inherited')} className="divide-y border-t bg-background">
            {inherited.map((item) => (
              <InheritedRow
                key={item.citation}
                item={item}
                disabled={disabled}
                onOverride={() =>
                  onChange([
                    ...items,
                    blank({
                      technologyId: item.technology.id,
                      technologyName: item.technology.name,
                      categoryId: item.category.id,
                      minVersion: item.minVersion ?? '',
                      maxVersion: item.maxVersion ?? '',
                      level: item.level,
                      relations: item.technology.relations,
                      ...specStateOf(item.specs),
                    }),
                  ])
                }
              />
            ))}
          </ul>
        </details>
      ) : null}
      <DndContext
        id="baseline-items"
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
      >
        <SortableContext items={items.map((i) => i.key)} strategy={verticalListSortingStrategy}>
          <ul className="flex flex-col gap-2">
            {items.map((item, index) => (
              <Row
                key={item.key}
                item={item}
                items={items}
                categories={categories}
                disabled={disabled}
                flagged={item.no !== undefined && flaggedNos.has(item.no)}
                overrides={overridesOf(item.no)}
                origin={
                  item.no === undefined
                    ? null
                    : (views.find((v) => v.no === item.no && v.origin !== 'inherited')?.origin ?? null)
                }
                suggestions={suggestionsOf(item)}
                onChange={(next) => onChange(items.map((current, i) => (i === index ? next : current)))}
                onRemove={() => onChange(items.filter((_, i) => i !== index))}
                onSuggest={(target) => void addSuggested(target)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {items.length === 0 ? <p className="text-xs text-muted">{t('empty')}</p> : null}
      {disabled ? null : (
        <Button
          type="button"
          variant="outline"
          size="toolbar"
          className="self-start"
          onClick={() => onChange([...items, blank()])}
        >
          <Plus aria-hidden className="size-4" />
          {t('add')}
        </Button>
      )}
    </section>
  )
}
