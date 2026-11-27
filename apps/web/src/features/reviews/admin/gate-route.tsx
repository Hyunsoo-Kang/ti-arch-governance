'use client'

import type { Schemas } from '@tig/api-client'
import { ClipboardCheck, Plus, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type KeyboardEvent, useState } from 'react'
import { cn } from '@/shared/lib/cn'

type Gate = Schemas['GateDto']

/**
 * 게이트 노선(005 FR-001~FR-003): 게이트를 역처럼 가로로 잇고 점선이 다음 역으로 흐른다.
 * 관리자는 역을 끌어서(또는 Alt+←→로) 순서를 바꾸고, 끝의 + 역에서 게이트를 더한다. 게이트는 지우지 않는다.
 */
export function GateRoute({
  gates,
  selectedId,
  canManage,
  busy,
  onSelect,
  onReorder,
  onCreate,
}: {
  gates: Gate[]
  selectedId: string | null
  canManage: boolean
  busy: boolean
  onSelect: (id: string) => void
  onReorder: (ids: string[]) => void
  onCreate: (name: string) => Promise<boolean>
}) {
  const t = useTranslations('reviews.admin')
  const [dragging, setDragging] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const active = gates.filter((g) => g.active).length

  const reorder = (id: string, to: number) => {
    const ids = gates.map((g) => g.id).filter((x) => x !== id)
    ids.splice(Math.max(0, Math.min(to, ids.length)), 0, id)
    onReorder(ids)
  }
  const onKey = (event: KeyboardEvent, id: string, index: number) => {
    if (!canManage || !event.altKey) return
    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault()
      reorder(id, index - 1)
    } else if (event.key === 'ArrowRight' && index < gates.length - 1) {
      event.preventDefault()
      reorder(id, index + 1)
    }
  }

  return (
    <section
      aria-labelledby="gate-route"
      className="relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#061240_0%,#0f2a86_55%,#2a63d8_100%)] px-6 pt-6 pb-8 text-white shadow-card"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-20 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:16px_16px]"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -left-16 size-72 rounded-full bg-sky-400/20 blur-3xl"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -top-20 right-10 size-56 rounded-full bg-indigo-300/20 blur-3xl"
      />

      <div className="relative flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-black tracking-[0.3em] text-sky-200/80">{t('routeEyebrow')}</p>
          <h2 id="gate-route" className="mt-1 text-xl font-black">
            {t('routeTitle', { active, total: gates.length })}
          </h2>
        </div>
        {canManage ? <p className="text-[11px] text-white/60">{t('reorderHint')}</p> : null}
      </div>

      <ol
        className={cn(
          'relative mt-6 flex overflow-x-auto pt-3 pb-1 transition-opacity',
          busy && 'opacity-70',
        )}
      >
        {gates.map((gate, index) => {
          const on = gate.id === selectedId
          const last = index === gates.length - 1 && !canManage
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
                if (dragging && dragging !== gate.id) reorder(dragging, index)
                setOver(null)
              }}
              className={cn(
                'relative flex min-w-40 flex-1 flex-col items-center transition-all duration-300',
                dragging === gate.id && 'scale-95 opacity-40',
              )}
            >
              {last ? null : (
                <span
                  aria-hidden
                  className={cn(
                    'm-dash-flow absolute top-7 left-1/2 h-0.5 w-full',
                    gate.active ? 'text-sky-200/70' : 'text-white/20',
                  )}
                />
              )}
              {over === gate.id && dragging !== gate.id ? (
                <span
                  aria-hidden
                  className="absolute top-0 -left-px h-14 w-1 rounded-full bg-sky-300 shadow-[0_0_12px_rgba(125,211,252,.9)]"
                />
              ) : null}
              <button
                type="button"
                aria-pressed={on}
                aria-label={t('stationLabel', { n: index + 1, name: gate.name })}
                onClick={() => onSelect(gate.id)}
                onKeyDown={(event) => onKey(event, gate.id, index)}
                className={cn(
                  'group relative z-10 grid size-14 place-items-center rounded-full text-lg font-black transition-all duration-500 ease-[cubic-bezier(.34,1.56,.64,1)] outline-none',
                  'focus-visible:ring-4 focus-visible:ring-sky-300/60',
                  canManage && 'cursor-grab active:cursor-grabbing',
                  on
                    ? 'scale-110 bg-white text-[#0f2a86] shadow-[0_0_0_6px_rgba(255,255,255,.15),0_10px_30px_rgba(0,0,0,.35)]'
                    : gate.active
                      ? 'bg-white/15 text-white ring-2 ring-white/50 backdrop-blur hover:scale-105 hover:bg-white/25'
                      : 'border-2 border-dashed border-white/30 bg-transparent text-white/40 hover:border-white/60',
                )}
              >
                {on ? (
                  <span className="absolute -inset-2.5 -z-10 rounded-full bg-white/20 motion-safe:animate-pulse" />
                ) : null}
                <span className="relative">{index + 1}</span>
                {gate.skippable ? (
                  <span className="absolute -top-2 -right-3 rounded-full bg-amber-300 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-amber-950 shadow">
                    {t('skipTag')}
                  </span>
                ) : null}
              </button>
              <span
                className={cn(
                  'mt-3 max-w-36 truncate text-sm font-black transition-colors',
                  on
                    ? 'text-white'
                    : gate.active
                      ? 'text-white/85'
                      : 'text-white/40 line-through decoration-white/30',
                )}
              >
                {gate.name}
              </span>
              <span
                className={cn(
                  'mt-1 flex items-center gap-2.5 font-mono text-[11px] tabular-nums',
                  on ? 'text-sky-100' : 'text-white/50',
                )}
              >
                <span className="inline-flex items-center gap-1">
                  <ClipboardCheck aria-hidden className="size-3" />
                  {gate.checklistVersionNo ? t('version', { n: gate.checklistVersionNo }) : '—'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users aria-hidden className="size-3" />
                  {gate.approvalLineVersionNo ? t('version', { n: gate.approvalLineVersionNo }) : '—'}
                </span>
              </span>
              {!gate.active ? (
                <span className="mt-1.5 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white/60">
                  {t('inactive')}
                </span>
              ) : null}
            </li>
          )
        })}
        {canManage ? (
          <li className="relative flex min-w-40 flex-1 flex-col items-center">
            {adding ? (
              <form
                className="flex w-full max-w-48 flex-col items-center gap-2 animate-in fade-in zoom-in-95"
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
                <span className="grid size-14 place-items-center rounded-full bg-white/20 ring-2 ring-white/70">
                  <Plus aria-hidden className="size-6" />
                </span>
                <input
                  autoFocus
                  aria-label={t('gateName')}
                  placeholder={t('gateName')}
                  maxLength={40}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  onKeyDown={(event) => event.key === 'Escape' && setAdding(false)}
                  className="h-9 w-full rounded-full bg-white/15 px-4 text-center text-sm font-bold text-white outline-none placeholder:text-white/50 focus:bg-white/25"
                />
                <button
                  type="submit"
                  disabled={!name.trim() || busy}
                  className="h-7 rounded-full bg-white px-4 text-xs font-black text-[#0f2a86] disabled:opacity-40"
                >
                  {t('save')}
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="group flex flex-col items-center gap-3 outline-none"
              >
                <span className="grid size-14 place-items-center rounded-full border-2 border-dashed border-white/40 text-white/70 transition-all duration-300 group-hover:rotate-90 group-hover:border-white group-hover:text-white group-focus-visible:ring-4 group-focus-visible:ring-sky-300/60">
                  <Plus aria-hidden className="size-6" />
                </span>
                <span className="text-sm font-black text-white/70 group-hover:text-white">
                  {t('addGate')}
                </span>
              </button>
            )}
          </li>
        ) : null}
      </ol>
    </section>
  )
}
