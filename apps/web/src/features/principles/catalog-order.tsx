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
import { GripVertical } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { Segment } from '@/shared/ui/segment'
import { EmptyState } from '@/shared/ui/empty-state'

type Area = Schemas['CatalogAreaDto']
type Entry = Area['principles'][number]

function Row({ entry, index }: { entry: Entry; index: number }) {
  const t = useTranslations('principles.order')
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: entry.code,
  })
  return (
    <li
      ref={setNodeRef}
      style={{
        transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined,
        transition,
      }}
      className={cn(
        'flex items-center gap-3 rounded-xl border bg-surface px-3 py-3',
        isDragging && 'relative z-10 shadow-card ring-2 ring-primary',
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={t('handle', { name: entry.name })}
        className="grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none active:cursor-grabbing"
      >
        <GripVertical aria-hidden className="size-4" />
      </button>
      <span className="w-6 text-right font-mono text-xs text-muted tabular-nums">{index + 1}</span>
      <span className="w-28 shrink-0 font-mono text-xs font-bold text-muted">{entry.code}</span>
      <span className="min-w-0 flex-1 truncate font-bold">{entry.name}</span>
    </li>
  )
}

export function CatalogOrder({ areas }: { areas: Area[] }) {
  const t = useTranslations('principles.order')
  const tc = useTranslations('principles.catalog.area')
  const problem = useProblemMessage()
  const [area, setArea] = useState(areas[0]?.area ?? 'TA')
  const [lists, setLists] = useState(() => Object.fromEntries(areas.map((a) => [a.area, a.principles])))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const items = lists[area] ?? []
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const nameOf = (id: unknown) => items.find((i) => i.code === id)?.name ?? String(id)
  const positionOf = (id: unknown) => items.findIndex((i) => i.code === id) + 1

  async function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const from = items.findIndex((i) => i.code === active.id)
    const to = items.findIndex((i) => i.code === over.id)
    const next = arrayMove(items, from, to)
    const previous = items
    setLists((l) => ({ ...l, [area]: next }))
    setSaving(true)
    setError(null)
    try {
      await unwrap(
        api.POST('/api/v1/principles/catalog/moves', {
          body: { code: String(active.id), after: next[to - 1]?.code ?? null },
        }),
      )
    } catch (cause) {
      setLists((l) => ({ ...l, [area]: previous }))
      setError(problem(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segment
          label={t('area')}
          options={areas.map((a) => a.area)}
          value={area}
          onChange={setArea}
          text={(v) => tc(v)}
        />
        <span role="status" className="text-xs text-muted">
          {saving ? t('saving') : t('hint')}
        </span>
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {items.length === 0 ? (
        <EmptyState className="rounded-2xl border bg-surface" title={t('empty')} />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={(event) => void onDragEnd(event)}
          accessibility={{
            screenReaderInstructions: { draggable: t('instructions') },
            announcements: {
              onDragStart: ({ active }) =>
                t('picked', { name: nameOf(active.id), position: positionOf(active.id) }),
              onDragOver: ({ active, over }) =>
                over ? t('over', { name: nameOf(active.id), position: positionOf(over.id) }) : undefined,
              onDragEnd: ({ active, over }) =>
                over ? t('dropped', { name: nameOf(active.id), position: positionOf(over.id) }) : undefined,
              onDragCancel: ({ active }) => t('cancelled', { name: nameOf(active.id) }),
            },
          }}
        >
          <SortableContext items={items.map((i) => i.code)} strategy={verticalListSortingStrategy}>
            <ol aria-label={t('list', { area: tc(area) })} className="flex flex-col gap-2">
              {items.map((entry, index) => (
                <Row key={entry.code} entry={entry} index={index} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}
    </div>
  )
}
