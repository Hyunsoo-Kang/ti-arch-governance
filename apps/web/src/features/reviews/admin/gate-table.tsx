'use client'

import type { Schemas } from '@tig/api-client'
import { ChevronDown, ChevronUp, ClipboardCheck, GripVertical, Plus, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type KeyboardEvent, useState } from 'react'
import { cn } from '@/shared/lib/cn'

type Gate = Schemas['GateDto']

/** 작은 켜기·끄기 스위치 */
export function Toggle({
  on,
  label,
  disabled,
  onChange,
}: {
  on: boolean
  label: string
  disabled?: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation()
        onChange(!on)
      }}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-50',
        on ? 'bg-primary' : 'bg-surface-2 ring-1 ring-inset ring-muted/30',
      )}
    >
      <span
        className={cn(
          'inline-block size-4 rounded-full bg-white shadow transition-transform duration-300 ease-[cubic-bezier(.34,1.56,.64,1)]',
          on ? 'translate-x-[18px]' : 'translate-x-0.5',
        )}
      />
    </button>
  )
}

/**
 * 게이트 노선(005 FR-001~FR-003): 게이트를 역처럼 세로로 잇는다. 관리자는 끌어서(또는 Alt+화살표로) 순서를 바꾸고,
 * 건너뛸 수 있음·사용 여부를 켜고 끈다. 게이트는 지우지 않는다.
 */
export function GateTable({
  gates,
  selectedId,
  canManage,
  busy,
  onSelect,
  onReorder,
  onPatch,
  onCreate,
}: {
  gates: Gate[]
  selectedId: string | null
  canManage: boolean
  busy: boolean
  onSelect: (id: string) => void
  onReorder: (ids: string[]) => void
  onPatch: (id: string, patch: { skippable?: boolean; active?: boolean }) => void
  onCreate: (name: string) => Promise<boolean>
}) {
  const t = useTranslations('reviews.admin')
  const [dragging, setDragging] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')

  const move = (id: string, step: number) => {
    const ids = gates.map((g) => g.id)
    const from = ids.indexOf(id)
    const to = from + step
    if (from < 0 || to < 0 || to >= ids.length) return
    ids.splice(to, 0, ...ids.splice(from, 1))
    onReorder(ids)
  }
  const drop = (target: string) => {
    if (!dragging || dragging === target) return
    const ids = gates.map((g) => g.id).filter((x) => x !== dragging)
    ids.splice(ids.indexOf(target), 0, dragging)
    onReorder(ids)
  }
  const onKey = (event: KeyboardEvent, id: string) => {
    if (!canManage || !event.altKey) return
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      move(id, -1)
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      move(id, 1)
    }
  }

  return (
    <section aria-labelledby="gate-route" className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 id="gate-route" className="text-sm font-black text-brand">
          {t('gates')}
        </h2>
        {canManage ? <span className="text-[11px] text-muted">{t('reorderHint')}</span> : null}
      </div>
      <ol className={cn('relative flex flex-col gap-2 transition-opacity', busy && 'opacity-70')}>
        <span
          aria-hidden
          className="absolute top-6 bottom-6 left-[27px] w-0.5 rounded-full bg-gradient-to-b from-primary/60 via-primary/30 to-surface-2"
        />
        {gates.map((gate, index) => {
          const on = gate.id === selectedId
          return (
            <li
              key={gate.id}
              draggable={canManage}
              onDragStart={(event) => {
                setDragging(gate.id)
                event.dataTransfer.effectAllowed = 'move'
              }}
              onDragEnd={() => {
                setDragging(null)
                setOver(null)
              }}
              onDragOver={(event) => {
                if (!dragging) return
                event.preventDefault()
                setOver(gate.id)
              }}
              onDrop={(event) => {
                event.preventDefault()
                drop(gate.id)
                setOver(null)
              }}
              className={cn(
                'relative transition-all duration-300',
                dragging === gate.id && 'scale-[0.98] opacity-40',
                over === gate.id && dragging !== gate.id && 'translate-y-1',
              )}
            >
              {over === gate.id && dragging !== gate.id ? (
                <span
                  aria-hidden
                  className="absolute -top-1.5 right-2 left-14 h-0.5 rounded-full bg-primary"
                />
              ) : null}
              <div
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-label={gate.name}
                onClick={() => onSelect(gate.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onSelect(gate.id)
                  }
                  onKey(event, gate.id)
                }}
                className={cn(
                  'group flex cursor-pointer items-center gap-3 rounded-2xl border bg-surface p-3 pr-4 transition-all duration-300 outline-none',
                  'focus-visible:ring-2 focus-visible:ring-primary',
                  on ? 'border-primary/50 shadow-card' : 'hover:border-primary/30 hover:bg-background',
                  !gate.active && 'opacity-60',
                )}
              >
                <span
                  className={cn(
                    'relative z-10 grid size-8 shrink-0 place-items-center rounded-full text-sm font-black transition-all duration-300',
                    on
                      ? 'scale-110 bg-primary text-white shadow-card'
                      : gate.active
                        ? 'bg-background text-brand ring-2 ring-primary/40'
                        : 'bg-surface-2 text-muted',
                  )}
                >
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-black text-foreground">{gate.name}</span>
                    {!gate.active ? (
                      <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-bold text-muted">
                        {t('inactive')}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 flex items-center gap-3 font-mono text-[11px] text-muted tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <ClipboardCheck aria-hidden className="size-3" />
                      {gate.checklistVersionNo ? t('version', { n: gate.checklistVersionNo }) : '—'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users aria-hidden className="size-3" />
                      {gate.approvalLineVersionNo ? t('version', { n: gate.approvalLineVersionNo }) : '—'}
                    </span>
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1.5 text-[11px] text-muted">
                  <label
                    className="inline-flex items-center gap-1.5"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {t('skippable')}
                    <Toggle
                      on={gate.skippable}
                      label={`${gate.name} ${t('skippable')}`}
                      disabled={!canManage || busy}
                      onChange={(skippable) => onPatch(gate.id, { skippable })}
                    />
                  </label>
                  <label
                    className="inline-flex items-center gap-1.5"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {t('active')}
                    <Toggle
                      on={gate.active}
                      label={`${gate.name} ${t('active')}`}
                      disabled={!canManage || busy}
                      onChange={(active) => onPatch(gate.id, { active })}
                    />
                  </label>
                </span>
                {canManage ? (
                  <span className="flex shrink-0 flex-col items-center">
                    <button
                      type="button"
                      aria-label={t('moveUp', { name: gate.name })}
                      disabled={index === 0 || busy}
                      onClick={(event) => {
                        event.stopPropagation()
                        move(gate.id, -1)
                      }}
                      className="grid size-6 place-items-center rounded text-muted hover:bg-surface-2 hover:text-foreground disabled:opacity-30"
                    >
                      <ChevronUp aria-hidden className="size-4" />
                    </button>
                    <GripVertical
                      aria-hidden
                      className="size-4 cursor-grab text-muted/60 active:cursor-grabbing"
                    />
                    <button
                      type="button"
                      aria-label={t('moveDown', { name: gate.name })}
                      disabled={index === gates.length - 1 || busy}
                      onClick={(event) => {
                        event.stopPropagation()
                        move(gate.id, 1)
                      }}
                      className="grid size-6 place-items-center rounded text-muted hover:bg-surface-2 hover:text-foreground disabled:opacity-30"
                    >
                      <ChevronDown aria-hidden className="size-4" />
                    </button>
                  </span>
                ) : null}
              </div>
            </li>
          )
        })}
      </ol>
      {canManage ? (
        adding ? (
          <form
            className="flex items-center gap-2 rounded-2xl border border-dashed border-primary/50 bg-background p-2 pl-3 animate-in fade-in slide-in-from-top-1"
            onSubmit={(event) => {
              event.preventDefault()
              if (!name.trim()) return
              void onCreate(name.trim()).then((ok) => {
                if (ok) {
                  setName('')
                  setAdding(false)
                }
              })
            }}
          >
            <input
              autoFocus
              aria-label={t('gateName')}
              placeholder={t('gateName')}
              maxLength={40}
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => event.key === 'Escape' && setAdding(false)}
              className="h-9 min-w-0 flex-1 bg-transparent text-sm font-bold outline-none"
            />
            <button
              type="submit"
              disabled={!name.trim() || busy}
              className="h-9 rounded-full bg-primary px-4 text-xs font-black text-white disabled:opacity-40"
            >
              {t('save')}
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed p-3 text-sm font-black text-muted transition-colors hover:border-primary/50 hover:text-brand"
          >
            <Plus aria-hidden className="size-4" />
            {t('addGate')}
          </button>
        )
      ) : null}
    </section>
  )
}
