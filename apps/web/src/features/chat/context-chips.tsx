'use client'

import { FileText, FolderKanban, Plus, Server, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { toApiError } from '@/shared/lib/api/problem'
import { cn } from '@/shared/lib/cn'
import { Input } from '@/shared/ui/field'
import type { ChatLabels } from './chat-labels'
import { MAX_CONTEXT_CHIPS } from './limits'
import { fetchContextChip } from './queries'
import type { ContextChip } from './use-chat-stream'

const ICON = { artifact: FileText, project: FolderKanban, system: Server, advice: Sparkles } as const

/** 맥락 칩(FR-010~FR-012): 보고 있는 화면은 자동으로 붙고, 빼거나 산출물 코드로 더 붙인다 */
export function ContextChips({
  chips,
  onRemove,
  onAdd,
  labels,
}: {
  chips: ContextChip[]
  onRemove: (chip: ContextChip) => void
  onAdd: (chip: ContextChip) => void
  labels: ChatLabels
}) {
  const { t } = labels
  const [adding, setAdding] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function add() {
    const ref = code.trim().toUpperCase()
    if (!ref) return
    if (chips.length >= MAX_CONTEXT_CHIPS) {
      setError(t('context.max'))
      return
    }
    let chip: ContextChip
    try {
      chip = await fetchContextChip({ kind: 'artifact', ref })
    } catch (cause) {
      // 없거나 볼 수 없는 것만 '찾을 수 없음' — 그 밖(서버·연결 오류)은 그 내용을 보인다
      const failure = toApiError(cause)
      setError(
        failure.code === 'not-found' || failure.code === 'forbidden'
          ? t('context.notFound')
          : (failure.problem?.detail ?? failure.problem?.title ?? failure.code),
      )
      return
    }
    onAdd(chip)
    setCode('')
    setError(null)
    setAdding(false)
  }

  return (
    <div className="flex flex-col gap-1.5">
      <ul aria-label={t('context.label')} className="flex flex-wrap items-center gap-1.5">
        {chips.map((chip) => {
          const Icon = ICON[chip.kind]
          return (
            <li
              key={`${chip.kind}:${chip.ref}`}
              className={cn(
                // m-ch-in은 display를 inline-block으로 덮으므로 배치에 손대지 않는 m-rise를 쓴다
                'm-rise inline-flex max-w-[min(100%,24rem)] min-w-0 items-center gap-1.5 rounded-full border py-0.5 pr-1 pl-2.5 text-xs',
                chip.transferBlocked ? 'border-dashed text-muted' : 'bg-primary/5 text-brand',
              )}
            >
              <Icon aria-hidden className="size-3.5 shrink-0" />
              {chip.kind === 'artifact' ? (
                <span className="shrink-0 font-mono whitespace-nowrap">{chip.ref}</span>
              ) : null}
              <span className="min-w-0 truncate font-bold">{chip.title}</span>
              {chip.draft ? (
                <span className="shrink-0 rounded-full bg-st-review/12 px-1.5 text-[10px] font-bold text-st-review">
                  {t('context.draft')}
                </span>
              ) : null}
              <button
                type="button"
                aria-label={t('context.remove', { title: chip.title })}
                onClick={() => onRemove(chip)}
                className="grid size-5 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
              >
                <X aria-hidden className="size-3" />
              </button>
            </li>
          )
        })}
        {chips.length < MAX_CONTEXT_CHIPS && !adding ? (
          <li>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="inline-flex items-center gap-1 rounded-full border border-dashed px-2.5 py-0.5 text-xs text-muted hover:text-foreground"
            >
              <Plus aria-hidden className="size-3" />
              {t('context.add')}
            </button>
          </li>
        ) : null}
      </ul>
      {chips.some((c) => c.transferBlocked) ? (
        <p className="text-[11px] text-muted">{t('context.blocked')}</p>
      ) : null}
      {adding ? (
        <form
          className="m-rise flex items-center gap-1.5"
          onSubmit={(event) => {
            event.preventDefault()
            void add()
          }}
        >
          <Input
            uiSize="sm"
            autoFocus
            aria-label={t('context.add')}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setAdding(false)
            }}
            placeholder={t('context.addPlaceholder')}
            className="min-w-0 flex-1 font-mono"
          />
          <button type="submit" className="h-9 shrink-0 rounded-lg bg-surface-2 px-3 text-xs font-bold">
            {t('context.addSubmit')}
          </button>
        </form>
      ) : null}
      {error ? (
        <p role="alert" className="text-[11px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}
