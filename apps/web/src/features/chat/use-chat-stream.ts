'use client'

import type { Schemas } from '@tig/api-client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { toApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'

export type ChatTurn = Schemas['ChatTurnDto']
export type ChatStep = Schemas['ChatStepDto']
export type ContextChip = Schemas['ChatContextChipDto']
export type ContextInput = Schemas['ChatContextInputDto']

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

/** 끊긴 뒤 폴링 간격(ADR-0025) */
const POLL_MS = 1000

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

/** SSE 본문에서 끝난 프레임을 떼어 낸다(남은 조각은 다음 읽기와 이어 붙인다) */
export function takeFrames(buffer: string): { frames: { event: string; data: string }[]; rest: string } {
  const parts = buffer.split('\n\n')
  const rest = parts.pop() ?? ''
  const frames = parts.flatMap((part) => {
    const lines = part.split('\n').filter((l) => !l.startsWith(':'))
    const data = lines
      .find((l) => l.startsWith('data:'))
      ?.slice(5)
      .trim()
    if (!data) return []
    return [
      {
        event:
          lines
            .find((l) => l.startsWith('event:'))
            ?.slice(6)
            .trim() ?? 'message',
        data,
      },
    ]
  })
  return { frames, rest }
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
          .catch(() => undefined)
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
            const data = JSON.parse(frame.data) as Record<string, unknown>
            if (frame.event === 'turn') {
              const event = data as unknown as Schemas['ChatTurnEventDto']
              turnId = event.turnId
              setConversationId(event.conversationId)
              patch(key, (t) => ({
                ...t,
                id: event.turnId,
                context: event.context,
                redactions: event.redactions,
              }))
            } else if (frame.event === 'step') {
              const { step } = data as unknown as Schemas['ChatStepEventDto']
              patch(key, (t) => ({ ...t, steps: mergeStep(t.steps, step) }))
            } else if (frame.event === 'delta') {
              const { text } = data as unknown as Schemas['ChatDeltaEventDto']
              patch(key, (t) => ({ ...t, text: t.text + text }))
            } else if (frame.event === 'answer') {
              const { turn } = data as unknown as Schemas['ChatAnswerEventDto']
              finished = true
              // 흘려 받은 글은 남겨 둔다(단어가 다 드러난 뒤 검증된 답으로 바뀐다)
              patch(key, (t) => ({ ...fromTurn(turn), key, text: t.text }))
            } else if (frame.event === 'error') {
              const event = data as unknown as Schemas['ChatErrorEventDto']
              finished = true
              patch(key, (t) => ({ ...t, status: 'failed', error: event.message }))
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
    if (live?.id) await api.POST('/api/v1/chat/turns/{id}/stop', { params: { path: { id: live.id } } })
  }, [turns])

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
    long: long || turns.length > 30,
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
