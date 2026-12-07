'use client'

import { ArrowLeft, ArrowUp, History, Plus, Sparkles, Square, X } from 'lucide-react'
import { type RefObject, useMemo, useRef, useState } from 'react'
import { chatExamples, pickRandom, seeded } from '@/shared/lib/ai-samples/pick'
import { useAiSamples, useSampleSeed } from '@/shared/lib/ai-samples/use-ai-samples'
import { ApiError } from '@/shared/lib/api/problem'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import type { ChatLabels } from './chat-labels'
import { ContextChips } from './context-chips'
import { ConversationList } from './conversation-list'
import { QUESTION_MAX } from './limits'
import { useInvalidateConversations } from './queries'
import { TurnView } from './turn-view'
import { useFollowBottom } from './use-follow-bottom'
import type { ChatStream, ContextChip } from './use-chat-stream'

/** 채팅 창(FR-002): 넓은 화면은 오른쪽에 겹치는 창, 좁은 화면은 전체 시트 */
/** 빈 채팅에 보이는 예시 질문 수 */
const EXAMPLE_COUNT = 3

export function ChatPanel({
  chat,
  chips,
  onRemoveChip,
  onAddChip,
  onClose,
  onRefused,
  labels,
  inputRef,
}: {
  chat: ChatStream
  chips: ContextChip[]
  onRemoveChip: (chip: ContextChip) => void
  onAddChip: (chip: ContextChip) => void
  onClose: () => void
  /** 한도·끔·진행 중으로 거절되면 Goo 버튼 알약으로도 알린다 */
  onRefused: (code: string) => void
  labels: ChatLabels
  inputRef: RefObject<HTMLTextAreaElement | null>
}) {
  const { t } = labels
  const problem = useProblemMessage()
  const invalidateConversations = useInvalidateConversations()
  const [view, setView] = useState<'chat' | 'list'>('chat')
  const samples = useAiSamples()
  const seed = useSampleSeed()
  const contextKind = chips[0]?.kind
  // 047: AI가 매일 만든 예시에서 열 때마다 골라 쓴다. 비었으면 고정 예시
  const { examples, placeholder } = useMemo(() => {
    const random = seeded(seed)
    const picked = samples ? chatExamples(samples, contextKind, EXAMPLE_COUNT, random) : []
    return {
      examples: picked.length > 0 ? picked : (t.raw('panel.examples') as string[]),
      placeholder:
        (samples ? pickRandom(samples.chatPlaceholder, 1, random)[0] : undefined) ?? t('panel.placeholder'),
    }
  }, [samples, seed, contextKind, t])
  const [question, setQuestion] = useState('')
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const contentRef = useRef<HTMLDivElement>(null)
  const followBottom = useFollowBottom(scrollRef, contentRef, view === 'chat')

  async function send(text = question) {
    const q = text.trim()
    if (!q || chat.busy) return
    setError(null)
    setQuestion('')
    followBottom()
    try {
      await chat.ask(
        q,
        chips.filter((c) => !c.transferBlocked).map(({ kind, ref }) => ({ kind, ref })),
      )
      void invalidateConversations()
    } catch (cause) {
      setQuestion(q)
      setError(problem(cause))
      if (cause instanceof ApiError) onRefused(cause.code)
    }
  }

  const remaining = chat.usage ? Math.max(0, chat.usage.dailyLimit - chat.usage.todayUsed) : null

  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-label={t('panel.title')}
      className={cn(
        'm-rise fixed z-40 flex flex-col overflow-hidden border bg-surface shadow-2xl',
        'inset-0 lg:inset-auto lg:top-20 lg:right-4 lg:bottom-24 lg:w-[420px] lg:rounded-3xl',
      )}
    >
      <header className="flex items-center gap-2 border-b px-4 py-3">
        {view === 'list' ? (
          <button
            type="button"
            aria-label={t('panel.back')}
            onClick={() => setView('chat')}
            className="grid size-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
          >
            <ArrowLeft aria-hidden className="size-4" />
          </button>
        ) : (
          <span aria-hidden className="grid size-8 place-items-center rounded-full bg-action text-white">
            <Sparkles className="size-4" />
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="text-sm font-black text-brand">
            {view === 'list' ? t('panel.conversations') : t('panel.title')}
          </h2>
          <p className="truncate text-[11px] text-muted">{t('panel.lead')}</p>
        </div>
        {view === 'chat' ? (
          <>
            <button
              type="button"
              aria-label={t('panel.conversations')}
              title={t('panel.conversations')}
              onClick={() => setView('list')}
              className="grid size-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
            >
              <History aria-hidden className="size-4" />
            </button>
            <button
              type="button"
              aria-label={t('panel.newChat')}
              title={t('panel.newChat')}
              disabled={chat.busy}
              onClick={() => {
                chat.reset()
                setError(null)
                inputRef.current?.focus()
              }}
              className="grid size-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground disabled:opacity-40"
            >
              <Plus aria-hidden className="size-4" />
            </button>
          </>
        ) : null}
        <button
          type="button"
          aria-label={t('panel.close')}
          onClick={onClose}
          className="grid size-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
        >
          <X aria-hidden className="size-4" />
        </button>
      </header>

      {view === 'list' ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <ConversationList
            current={chat.conversationId}
            labels={labels}
            onOpen={(id) => {
              void chat.open(id).then(() => setView('chat'))
            }}
          />
        </div>
      ) : (
        <>
          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
            <div ref={contentRef}>
              {chat.turns.length === 0 ? (
                <div className="flex flex-col gap-4 pt-6">
                  <div className="flex flex-col gap-1">
                    <p className="text-lg font-black text-brand">{t('panel.emptyTitle')}</p>
                    <p className="text-xs leading-relaxed text-muted">{t('panel.emptyLead')}</p>
                  </div>
                  <ul className="flex flex-col gap-2">
                    {examples.map((example, i) => (
                      <li key={example} className="m-rise" style={{ ['--d' as string]: `${i * 60}ms` }}>
                        <button
                          type="button"
                          onClick={() => void send(example)}
                          className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-left text-sm transition-colors hover:border-primary/50 hover:text-brand"
                        >
                          {example}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <ol className="flex flex-col gap-5">
                  {chat.turns.map((turn) => (
                    <TurnView key={turn.key} turn={turn} labels={labels} onFeedback={chat.replaceTurn} />
                  ))}
                </ol>
              )}
            </div>
          </div>

          <form
            className="flex flex-col gap-2 border-t bg-background/60 px-4 py-3"
            onSubmit={(event) => {
              event.preventDefault()
              void send()
            }}
          >
            {chat.long ? <p className="text-[11px] text-st-waiver">{t('panel.long')}</p> : null}
            <ContextChips chips={chips} onRemove={onRemoveChip} onAdd={onAddChip} labels={labels} />
            {error ? (
              <p role="alert" className="text-xs text-danger">
                {error}
              </p>
            ) : null}
            <div className="flex items-end gap-2 rounded-2xl border bg-surface px-3 py-2 focus-within:border-primary">
              <textarea
                ref={inputRef}
                aria-label={t('panel.placeholder')}
                rows={1}
                maxLength={QUESTION_MAX}
                value={question}
                placeholder={placeholder}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    void send()
                  }
                }}
                className="max-h-40 min-h-6 flex-1 resize-none bg-transparent text-sm leading-6 [field-sizing:content] focus:outline-none"
              />
              {chat.busy ? (
                <button
                  type="button"
                  aria-label={t('panel.stop')}
                  onClick={() => void chat.stop()}
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-background transition-transform active:scale-90"
                >
                  <Square aria-hidden className="size-3 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  aria-label={t('panel.send')}
                  disabled={!question.trim()}
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-action text-white transition-[transform,opacity] active:scale-90 disabled:opacity-35"
                >
                  <ArrowUp aria-hidden className="size-4" />
                </button>
              )}
            </div>
            {remaining !== null ? (
              <span className="self-end text-[11px] text-muted tabular-nums">
                {t('panel.remaining', { n: remaining })}
              </span>
            ) : null}
          </form>
        </>
      )}
    </section>
  )
}
