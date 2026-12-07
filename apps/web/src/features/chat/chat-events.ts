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

/** 흐름이 어떻게 끝났는지: 답·오류로 끝남, 질문 번호를 받은 뒤 끊김(폴링으로 이어 본다), 번호도 못 받고 끊김 */
export type ChatStreamEnd = { kind: 'finished' } | { kind: 'cut'; turnId: string } | { kind: 'lost' }

/** SSE 흐름을 끝까지 읽어 이벤트마다 알리고, 어떻게 끝났는지 돌려준다(끊겨도 던지지 않는다) */
export async function readChatStream(
  body: ReadableStream<string>,
  onEvent: (event: ChatStreamEvent) => void,
): Promise<ChatStreamEnd> {
  const reader = body.getReader()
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
        if (event.type === 'turn') turnId = event.turnId
        if (event.type === 'answer' || event.type === 'error') finished = true
        onEvent(event)
      }
    }
  } catch {
    // 흐름이 끊겼다: 어디까지 받았는지로 끝을 가린다
  }
  if (finished) return { kind: 'finished' }
  return turnId ? { kind: 'cut', turnId } : { kind: 'lost' }
}
