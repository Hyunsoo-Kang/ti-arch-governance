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
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { ChevronRight, Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { Button } from '@/shared/ui/button'
import type { CategoryOption } from '@/shared/ui/category-picker'
import {
  blankItem,
  type DraftItem,
  type ItemView,
  specStateOf,
  type Suggestion,
  suggestionsFor,
} from './draft-item'
import { InheritedRow } from './inherited-row'
import { ItemRow } from './item-row'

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
  const present = new Set([...items.map((i) => i.technologyId), ...inherited.map((i) => i.technology.id)])

  async function addSuggested(target: Suggestion) {
    const tech = await unwrap(
      api.GET('/api/v1/technologies/{id}', { params: { path: { id: target.id } } }),
    ).catch(() => null)
    onChange([
      ...items,
      blankItem({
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
                    blankItem({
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
              <ItemRow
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
                suggestions={suggestionsFor(item, present)}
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
          onClick={() => onChange([...items, blankItem()])}
        >
          <Plus aria-hidden className="size-4" />
          {t('add')}
        </Button>
      )}
    </section>
  )
}
