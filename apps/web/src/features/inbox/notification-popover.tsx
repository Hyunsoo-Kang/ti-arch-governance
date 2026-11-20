'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Popover } from 'radix-ui'
import { useState } from 'react'
import { api, PASSIVE_HEADERS } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { formatKstDateTime } from '@/shared/lib/datetime'

const POLL_MS = 30_000
const KEY = ['notifications'] as const

export function NotificationPopover({ over = false }: { over?: boolean }) {
  const t = useTranslations('inbox')
  const router = useRouter()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const query = useQuery({
    queryKey: KEY,
    refetchInterval: POLL_MS,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/inbox/notifications', {
          params: { query: { limit: 20 } },
          headers: PASSIVE_HEADERS,
        }),
      ),
  })
  const read = useMutation({
    mutationFn: (body: { ids?: string[]; all?: boolean }) =>
      unwrap(api.POST('/api/v1/inbox/notifications/read', { body })),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  })
  const unread = query.data?.unreadCount ?? 0
  const items = query.data?.items ?? []

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label={unread > 0 ? t('bellUnread', { count: unread }) : t('bell')}
        className={cn(
          'app-no-drag relative grid size-10 place-items-center rounded-full border transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
          over
            ? 'border-white/25 bg-white/10 text-white backdrop-blur hover:bg-white/20'
            : 'bg-surface text-muted hover:border-muted hover:text-foreground',
        )}
      >
        <Bell aria-hidden className="size-[18px]" />
        {unread > 0 ? (
          <span
            aria-hidden
            className="m-check-pop absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[10px] font-black text-white ring-2 ring-background"
          >
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={10}
          className="m-menu-in z-50 w-[min(380px,calc(100vw-32px))] overflow-hidden rounded-2xl border bg-background shadow-[0_24px_60px_-20px_rgb(5_20_105/0.35)] focus:outline-none"
        >
          <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
            <p className="text-sm font-black text-brand">{t('title')}</p>
            {unread > 0 ? (
              <button
                type="button"
                onClick={() => read.mutate({ all: true })}
                className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold text-link hover:bg-primary/10"
              >
                <CheckCheck aria-hidden className="size-3.5" />
                {t('readAll')}
              </button>
            ) : null}
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted">{t('emptyNotifications')}</p>
          ) : (
            <ul className="max-h-96 divide-y overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!n.readAt) read.mutate({ ids: [n.id] })
                      setOpen(false)
                      router.push(n.link)
                    }}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2/60 focus-visible:bg-surface-2/60 focus-visible:outline-none"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'mt-1.5 size-2 shrink-0 rounded-full',
                        n.readAt ? 'bg-transparent' : 'bg-primary',
                      )}
                    />
                    <span className="min-w-0">
                      <span
                        className={cn(
                          'block text-sm leading-snug',
                          n.readAt ? 'text-muted' : 'font-bold text-foreground',
                        )}
                      >
                        {n.title}
                        {n.readAt ? null : <span className="sr-only"> ({t('unread')})</span>}
                      </span>
                      <span className="mt-0.5 block font-mono text-[11px] text-muted">
                        {formatKstDateTime(n.createdAt)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
