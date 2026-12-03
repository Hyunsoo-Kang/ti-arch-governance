import type { Schemas } from '@tig/api-client'

export type ChatStreamEvent =
  | Schemas['ChatTurnEventDto']
  | Schemas['ChatStepEventDto']
  | Schemas['ChatDeltaEventDto']
  | Schemas['ChatAnswerEventDto']
  | Schemas['ChatErrorEventDto']

interface Frame {
  event: string
  data: string
}

const EVENT_TYPES: readonly ChatStreamEvent['type'][] = ['turn', 'step', 'delta', 'answer', 'error']

/** SSE 본문에서 끝난 프레임을 떼어 낸다(남은 조각은 다음 읽기와 이어 붙인다) */
export function takeFrames(buffer: string): { frames: Frame[]; rest: string } {
  const parts = buffer.split('\n\n')
  const rest = parts.pop() ?? ''
  const frames = parts.flatMap((part) => {
    const lines = part.split('\n').filter((l) => !l.startsWith(':'))
    const data = lines
      .find((l) => l.startsWith('data:'))
      ?.slice(5)
      .trim()
    if (!data) return []
    const event =
      lines
        .find((l) => l.startsWith('event:'))
        ?.slice(6)
        .trim() ?? 'message'
    return [{ event, data }]
  })
  return { frames, rest }
}

/** 알 수 없는 이벤트는 건너뛴다. 본문 모양은 서버 SSE 계약(ChatXxxEventDto)을 믿는다 */
export function parseChatEvent(frame: Frame): ChatStreamEvent | null {
  const type = EVENT_TYPES.find((t) => t === frame.event)
  if (!type) return null
  const body = JSON.parse(frame.data) as Record<string, unknown>
  return { ...body, type } as ChatStreamEvent
}
