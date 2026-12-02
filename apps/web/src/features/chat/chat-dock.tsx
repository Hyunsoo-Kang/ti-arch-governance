'use client'

import { useQuery } from '@tanstack/react-query'
import { FilePlus2, History, MessageCircle } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { GooMenu, type GooMenuHandle } from '@/shared/ui/motion/goo-menu'
import { useChatLabels } from './chat-labels'
import { ChatPanel } from './chat-panel'
import { contextFromPath } from './context-from-path'
import { type ContextChip, useChatStream } from './use-chat-stream'

const sameChip = (a: ContextChip, b: { kind: string; ref: string }) => a.kind === b.kind && a.ref === b.ref

/**
 * 모든 화면의 AI 채팅(008 FR-001·FR-002). 셸 레이아웃에 한 번 붙어 화면을 옮겨도 창·대화·진행 중 답이 이어진다.
 * 보고 있는 화면의 산출물을 맥락 칩으로 자동으로 붙인다(research R4).
 */
export function ChatDock() {
  const labels = useChatLabels()
  const { t } = labels
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()
  const chat = useChatStream()
  const goo = useRef<GooMenuHandle>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const [open, setOpen] = useState(false)
  const [manual, setManual] = useState<ContextChip[]>([])
  const [dismissed, setDismissed] = useState<string | null>(null)

  const here = contextFromPath(pathname, new URLSearchParams(search.toString()))
  const hereKey = here ? `${here.kind}:${here.ref}` : null
  const auto = useQuery({
    queryKey: ['chat-context', hereKey],
    enabled: open && here !== null,
    retry: false,
    staleTime: 60_000,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/chat/context', {
          params: { query: { kind: here?.kind ?? 'artifact', ref: here?.ref ?? '' } },
        }),
      ),
  })
  const autoChip = auto.data && hereKey !== dismissed ? auto.data : null
  const chips = [
    ...(autoChip ? [autoChip] : []),
    ...manual.filter((m) => !autoChip || !sameChip(m, autoChip)),
  ].slice(0, 3)

  const { refreshUsage } = chat
  useEffect(() => {
    if (open) void refreshUsage()
  }, [open, refreshUsage])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      {open ? (
        <ChatPanel
          chat={chat}
          chips={chips}
          labels={labels}
          inputRef={inputRef}
          onClose={() => setOpen(false)}
          onRemoveChip={(chip) => {
            if (autoChip && sameChip(autoChip, chip)) setDismissed(hereKey)
            setManual((list) => list.filter((m) => !sameChip(m, chip)))
          }}
          onAddChip={(chip) => setManual((list) => [...list.filter((m) => !sameChip(m, chip)), chip])}
          onRefused={(code) => {
            const key =
              code === 'ai-quota-exceeded'
                ? 'toast.quota'
                : code === 'ai-disabled'
                  ? 'toast.disabled'
                  : code === 'ai-busy'
                    ? 'toast.busy'
                    : null
            if (key) goo.current?.toast(t(key))
          }}
        />
      ) : null}
      <GooMenu
        ref={goo}
        label={t('menu.label')}
        storageKey="tig-goo-corner"
        className={open ? 'max-lg:hidden' : undefined}
        items={[
          {
            key: 'chat',
            label: t('menu.chat'),
            icon: <MessageCircle className="size-5" />,
            onSelect: () => {
              setOpen(true)
              requestAnimationFrame(() => inputRef.current?.focus())
            },
          },
          {
            key: 'new',
            label: t('menu.newAdvice'),
            icon: <FilePlus2 className="size-5" />,
            onSelect: () => router.push('/advisor/new'),
          },
          {
            key: 'history',
            label: t('menu.history'),
            icon: <History className="size-5" />,
            onSelect: () => router.push('/advisor'),
          },
        ]}
      />
    </>
  )
}
