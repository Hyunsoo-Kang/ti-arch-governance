/**
 * 011 보정 판정(calibrated judgments) 포트. 글을 만들지 않고, 주어진 상태(state)에 대해 정해진 꼴의 질문에
 * 확률·신뢰도가 붙은 값으로 답한다(TypeSafe System One / Jev). 판정은 늘 보조 신호다 — 실패하면 null을 돌려
 * 부르는 쪽이 기존 동작(판정 없음)으로 넘어간다. 외부 전송 전 개인정보 가림·부문 외부 전송 통제는 부르는 쪽 책임.
 */
export type JudgeQuestion =
  | { type: 'noul'; instructions: string; criteria?: { true?: string; false?: string } }
  | { type: 'choice'; instructions: string; criteria: Record<string, string> }
  | { type: 'score'; instructions: string; criteria: string[] }

export type JudgeAnswer =
  | { type: 'noul'; noul: number }
  | { type: 'choice'; choice: string; confidence: number; probabilities: Record<string, number> }
  | { type: 'score'; score: number; confidence: number; probabilities: Record<string, number> }

export interface JudgeInput {
  /** 판정 대상. 글·객체·배열 */
  state: unknown
  /** 질문 이름 → 질문. 이름은 모델에 보이지 않고 답의 키로만 쓰인다 */
  questions: Record<string, JudgeQuestion>
  /** 감사·지표용 용도 */
  purpose: JudgePurpose
}

export type JudgePurpose = 'claim_support' | 'scope' | 'adr_check' | 'compliance'

export interface JudgeResult {
  model: string
  answers: Record<string, JudgeAnswer>
  inputTokens: number
  latencyMs: number
}

export interface Judge {
  /** 키가 있어 실제로 부를 수 있는가 */
  available(): boolean
  /** 실패(시간 초과·제공자 오류·잘못된 응답)는 null */
  judge(input: JudgeInput): Promise<JudgeResult | null>
}

export const JUDGE = Symbol('JUDGE')

/** score 답을 0~1로 정규화(단계 수 - 1로 나눔) */
export function normalizedScore(answer: JudgeAnswer | undefined, levels: number): number | null {
  if (!answer || answer.type !== 'score' || levels < 2) return null
  return Math.min(1, Math.max(0, answer.score / (levels - 1)))
}

export const round3 = (p: number): number => Math.round(p * 1000) / 1000

/** noul 확률. 문서 권장 경계 0.7(예)·0.3(아니오), 그 사이는 사람 확인 */
export const NOUL_YES = 0.7
export const NOUL_NO = 0.3
