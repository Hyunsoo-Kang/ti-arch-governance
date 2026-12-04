'use client'

import { BASELINE_ITEM_DESCRIPTION_MAX } from '@tig/rules'
import { useSortable } from '@dnd-kit/sortable'
import { ChevronDown, GripVertical, Link2, Plus, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { type CategoryOption, CategoryPicker, templateOf } from '@/shared/ui/category-picker'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { TechnologyCombobox } from '@/shared/ui/technology-combobox'
import { LEVEL_META, LEVELS, LevelBadge } from '../level-badge'
import { SpecFields } from '../spec-fields'
import {
  type DraftItem,
  isRetiring,
  type ItemView,
  replacementCandidates,
  type Suggestion,
} from './draft-item'

const input =
  'h-9 w-full rounded-lg border bg-background px-3 text-[13px] focus:border-primary focus:outline-none disabled:opacity-60'

export function ItemRow({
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
  const { candidates: replacements, successors } = replacementCandidates(item, items)
  const retiring = isRetiring(item.level)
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
            maxLength={BASELINE_ITEM_DESCRIPTION_MAX}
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
