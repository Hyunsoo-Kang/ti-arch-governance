'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, MessagesSquare } from 'lucide-react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { formatKstDateTime } from '@/shared/lib/datetime'
import type { ChatLabels } from './chat-labels'

/** 지난 대화(FR-016·FR-017): 최근순, 다시 열기·보관 */
export function ConversationList({
  current,
  onOpen,
  labels,
}: {
  current: string | null
  onOpen: (id: string) => void
  labels: ChatLabels
}) {
  const { t } = labels
  const client = useQueryClient()
  const list = useQuery({
    queryKey: ['chat-conversations'],
    queryFn: () => unwrap(api.GET('/api/v1/chat/conversations', { params: { query: { limit: 30 } } })),
  })
  const archive = async (id: string) => {
    await unwrap(api.POST('/api/v1/chat/conversations/{id}/archive', { params: { path: { id } } }))
    await client.invalidateQueries({ queryKey: ['chat-conversations'] })
  }
  const items = list.data?.items ?? []
  if (list.isSuccess && items.length === 0)
    return <p className="px-4 py-10 text-center text-sm text-muted">{t('panel.noConversations')}</p>
  return (
    <ul className="flex flex-col gap-1 p-2">
      {items.map((c, i) => (
        <li
          key={c.id}
          className={cn(
            'group m-rise flex items-center gap-2 rounded-xl px-3 py-2.5 transition-colors hover:bg-surface',
            c.id === current && 'bg-primary/5',
          )}
          style={{ ['--d' as string]: `${i * 30}ms` }}
        >
          <MessagesSquare aria-hidden className="size-4 shrink-0 text-muted" />
          <button
            type="button"
            onClick={() => onOpen(c.id)}
            className="flex min-w-0 flex-1 flex-col text-left"
          >
            <span className="truncate text-sm font-bold text-foreground">{c.title}</span>
            <span className="text-[11px] text-muted tabular-nums">
              {formatKstDateTime(c.lastTurnAt)} · {t('panel.turns', { n: c.turnCount })}
              {c.streaming ? ` · ${t('panel.streaming')}` : ''}
            </span>
          </button>
          <button
            type="button"
            aria-label={`${c.title} ${t('panel.archive')}`}
            onClick={() => void archive(c.id)}
            className="grid size-7 place-items-center rounded-full text-muted opacity-0 transition-opacity group-hover:opacity-100 hover:bg-surface-2 hover:text-foreground focus-visible:opacity-100"
          >
            <Archive aria-hidden className="size-3.5" />
          </button>
        </li>
      ))}
    </ul>
  )
}
