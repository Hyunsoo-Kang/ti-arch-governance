import { CHAT_LONG_CONVERSATION_TURNS } from '@tig/rules'

/** 이어 묻기 입력(research R5): 최근 문답 6개 + 그 앞의 결정적 요약. 요약에 모델을 쓰지 않는다 */

export const RECENT_TURNS = 6
export const DIGEST_QUESTION_CHARS = 120
/** 이 수를 넘으면 새 대화를 권한다(막지는 않음, FR-018). 웹이 흐르는 중에도 같은 수로 알리도록 @tig/rules 한 곳 */
export const LONG_CONVERSATION = CHAT_LONG_CONVERSATION_TURNS

export interface PastTurn {
  question: string
  answer: string
  citations: readonly string[]
}

export interface ChatHistory {
  digest: string | null
  recent: PastTurn[]
}

const clip = (text: string, max: number) => {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max)}…` : flat
}

export function chatHistory(turns: readonly PastTurn[]): ChatHistory {
  const older = turns.slice(0, Math.max(0, turns.length - RECENT_TURNS))
  const recent = turns.slice(-RECENT_TURNS)
  if (older.length === 0) return { digest: null, recent: [...recent] }
  const refs = [...new Set(older.flatMap((t) => t.citations))]
  const lines = [
    '이전 질문:',
    ...older.map((t, i) => `${i + 1}. ${clip(t.question, DIGEST_QUESTION_CHARS)}`),
    ...(refs.length > 0 ? ['이전 답에서 인용한 근거:', refs.join(', ')] : []),
  ]
  return { digest: lines.join('\n'), recent: [...recent] }
}
