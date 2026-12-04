'use client'

import type { Schemas } from '@tig/api-client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { toApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { parseChatEvent, takeFrames } from './chat-events'
import { LONG_CONVERSATION_TURNS, POLL_MS } from './limits'

export type ChatTurn = Schemas['ChatTurnDto']
type ChatStep = Schemas['ChatStepDto']
export type ContextChip = Schemas['ChatContextChipDto']
type ContextInput = Schemas['ChatContextInputDto']

/** 화면에 그리는 질문 하나(흐르는 중이면 turn이 없다) */
export interface LiveTurn {
  key: string
  id: string | null
  question: string
  redactions: Record<string, number>
  context: ContextChip[]
  steps: ChatStep[]
  text: string
  status: ChatTurn['status']
  turn: ChatTurn | null
  error: string | null
}

const GONE: ReadonlySet<string> = new Set(['not-found', 'forbidden', 'unauthenticated'])
const messageOf = (failure: ReturnType<typeof toApiError>): string =>
  failure.problem?.detail ?? failure.problem?.title ?? failure.code

const fromTurn = (turn: ChatTurn): LiveTurn => ({
  key: turn.id,
  id: turn.id,
  question: turn.question,
  redactions: turn.redactions,
  context: turn.context,
  steps: turn.steps,
  text: turn.draftText ?? '',
  status: turn.status,
  turn: turn.status === 'streaming' ? null : turn,
  error: null,
})

function mergeStep(steps: ChatStep[], step: ChatStep): ChatStep[] {
  const index = steps.findIndex((s) => s.seq === step.seq)
  if (index < 0) return [...steps, step].sort((a, b) => a.seq - b.seq)
  return steps.map((s, i) => (i === index ? step : s))
}

/**
 * 채팅 상태와 흐름 읽기(008 research R1). 질문 응답을 SSE로 읽고, 흐름이 끊기면 질문 상태를 1초마다 폴링해 이어 보인다.
 */
export function useChatStream() {
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [turns, setTurns] = useState<LiveTurn[]>([])
  const [usage, setUsage] = useState<Schemas['ChatUsageDto'] | null>(null)
  const [long, setLong] = useState(false)
  const polls = useRef(new Map<string, ReturnType<typeof setInterval>>())

  const patch = useCallback((key: string, next: (t: LiveTurn) => LiveTurn) => {
    setTurns((list) => list.map((t) => (t.key === key ? next(t) : t)))
  }, [])

  const refreshUsage = useCallback(async () => {
    const page = await unwrap(
      api.GET('/api/v1/chat/conversations', { params: { query: { limit: 1 } } }),
    ).catch(() => null)
    if (page) setUsage(page.usage)
  }, [])

  const poll = useCallback(
    (key: string, id: string) => {
      if (polls.current.has(id)) return
      const timer = setInterval(() => {
        void unwrap(api.GET('/api/v1/chat/turns/{id}', { params: { path: { id } } }))
          .then((turn) => {
            patch(key, (t) => ({ ...fromTurn(turn), key: t.key, text: turn.draftText ?? t.text }))
            if (turn.status !== 'streaming') {
              clearInterval(timer)
              polls.current.delete(id)
            }
          })
          .catch((error: unknown) => {
            // 사라졌거나 볼 수 없는 답변은 다시 물어도 같다 — 멈추고 실패로 보인다. 그 밖(일시 오류)은 다음 주기에 다시 묻는다
            const failure = toApiError(error)
            if (!GONE.has(failure.code)) return
            clearInterval(timer)
            polls.current.delete(id)
            patch(key, (t) => ({ ...t, status: 'failed', error: messageOf(failure) }))
          })
      }, POLL_MS)
      polls.current.set(id, timer)
    },
    [patch],
  )

  useEffect(() => {
    const timers = polls.current
    return () => {
      for (const timer of timers.values()) clearInterval(timer)
      timers.clear()
    }
  }, [])

  const ask = useCallback(
    async (question: string, context: ContextInput[]): Promise<void> => {
      const key = `live-${Date.now()}`
      setTurns((list) => [
        ...list,
        {
          key,
          id: null,
          question,
          redactions: {},
          context: [],
          steps: [],
          text: '',
          status: 'streaming',
          turn: null,
          error: null,
        },
      ])
      let response: Response
      try {
        response = await fetch('/api/v1/chat/turns', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
          body: JSON.stringify({ ...(conversationId ? { conversationId } : {}), question, context }),
        })
      } catch (cause) {
        setTurns((list) => list.filter((t) => t.key !== key))
        throw toApiError(cause)
      }
      if (!response.ok || !response.body) {
        setTurns((list) => list.filter((t) => t.key !== key))
        throw toApiError(await response.json().catch(() => null), response)
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer = ''
      let turnId: string | null = null
      let finished = false
      try {
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          const { frames, rest } = takeFrames(buffer + value)
          buffer = rest
          for (const frame of frames) {
            const event = parseChatEvent(frame)
            if (!event) continue
            switch (event.type) {
              case 'turn':
                turnId = event.turnId
                setConversationId(event.conversationId)
                patch(key, (t) => ({
                  ...t,
                  id: event.turnId,
                  context: event.context,
                  redactions: event.redactions,
                }))
                break
              case 'step':
                patch(key, (t) => ({ ...t, steps: mergeStep(t.steps, event.step) }))
                break
              case 'delta':
                patch(key, (t) => ({ ...t, text: t.text + event.text }))
                break
              case 'answer':
                finished = true
                // 흘려 받은 글은 남겨 둔다(단어가 다 드러난 뒤 검증된 답으로 바뀐다)
                patch(key, (t) => ({ ...fromTurn(event.turn), key, text: t.text }))
                break
              case 'error':
                finished = true
                patch(key, (t) => ({ ...t, status: 'failed', error: event.message }))
                break
              default: {
                const exhaustive: never = event
                return exhaustive
              }
            }
          }
        }
      } catch {
        // 흐름이 끊겼다: 아래에서 폴링으로 이어 본다
      }
      if (!finished && turnId) poll(key, turnId)
      void refreshUsage()
    },
    [conversationId, patch, poll, refreshUsage],
  )

  const stop = useCallback(async () => {
    const live = turns.find((t) => t.status === 'streaming' && t.id)
    if (!live?.id) return
    try {
      await unwrap(api.POST('/api/v1/chat/turns/{id}/stop', { params: { path: { id: live.id } } }))
    } catch (error) {
      // 멈춤 요청이 실패하면 그 답변에 알린다(버튼이 아무 일도 안 한 것처럼 보이지 않게)
      patch(live.key, (t) => ({ ...t, error: messageOf(toApiError(error)) }))
    }
  }, [patch, turns])

  const open = useCallback(
    async (id: string) => {
      const conversation = await unwrap(
        api.GET('/api/v1/chat/conversations/{id}', { params: { path: { id } } }),
      )
      setConversationId(conversation.id)
      setLong(conversation.long)
      const loaded = conversation.turns.map(fromTurn)
      setTurns(loaded)
      for (const t of loaded) if (t.status === 'streaming' && t.id) poll(t.key, t.id)
    },
    [poll],
  )

  const reset = useCallback(() => {
    setConversationId(null)
    setTurns([])
    setLong(false)
  }, [])

  const replaceTurn = useCallback((turn: ChatTurn) => {
    setTurns((list) => list.map((t) => (t.id === turn.id ? { ...fromTurn(turn), key: t.key } : t)))
  }, [])

  return {
    conversationId,
    turns,
    usage,
    long: long || turns.length > LONG_CONVERSATION_TURNS,
    busy: turns.some((t) => t.status === 'streaming'),
    ask,
    stop,
    open,
    reset,
    refreshUsage,
    replaceTurn,
  }
}

export type ChatStream = ReturnType<typeof useChatStream>
