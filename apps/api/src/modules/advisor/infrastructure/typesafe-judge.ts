import { Logger } from '@nestjs/common'
import type { FetchResponse } from '../../../shared/http/fetcher.js'
import type { Judge, JudgeAnswer, JudgeInput, JudgeResult } from '../application/judge.js'

/** shared/http/fetcher와 같은 이유: Vercel 빌드의 타입 검사는 전역 Response에 ok·status 등이 없는 것으로 본다 */
type JudgeResponse = FetchResponse & { headers: { get(name: string): string | null } }
export type JudgeFetch = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal },
) => Promise<JudgeResponse>
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- Vercel 빌드 타입 검사용 변환(shared/http/fetcher 참고)
const defaultFetch: JudgeFetch = (url, init) => fetch(url, init) as unknown as Promise<JudgeResponse>

const ENDPOINT = 'https://api.typesafe.ai/v1/systemone'
/** 문턱값을 맞춰 두었으므로 별칭 대신 판 고정(별칭은 옮겨질 수 있음) */
export const TYPESAFE_MODEL = 'jev-1.14.0'
const TIMEOUT_MS = 8_000
const RETRIES = 2

/** TypeSafe System One(fetch, SDK 없음). 429·529는 짧게 물러섰다 다시, 그 밖의 실패는 null */
export class TypeSafeJudge implements Judge {
  private readonly log = new Logger('TypeSafeJudge')

  constructor(
    private readonly apiKey: string | undefined,
    private readonly fetchImpl: JudgeFetch = defaultFetch,
  ) {}

  available(): boolean {
    return Boolean(this.apiKey)
  }

  async judge(input: JudgeInput): Promise<JudgeResult | null> {
    if (!this.apiKey) return null
    const started = Date.now()
    const body = JSON.stringify({ model: TYPESAFE_MODEL, state: input.state, questions: input.questions })
    for (let attempt = 0; attempt <= RETRIES; attempt++) {
      try {
        const res = await this.fetchImpl(ENDPOINT, {
          method: 'POST',
          headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
          body,
          signal: AbortSignal.timeout(TIMEOUT_MS),
        })
        if (res.status === 429 || res.status === 529) {
          const after = Number(res.headers.get('retry-after'))
          await sleep(Number.isFinite(after) && after > 0 ? Math.min(after * 1000, 4000) : 400 * 2 ** attempt)
          continue
        }
        if (!res.ok) {
          this.log.warn(`judge ${input.purpose} failed: HTTP ${res.status}`)
          return null
        }
        const json = (await res.json()) as {
          model?: unknown
          answers?: Record<string, unknown>
          usage?: { input_tokens?: unknown }
        }
        const answers = parseAnswers(json.answers, Object.keys(input.questions))
        if (!answers) {
          this.log.warn(`judge ${input.purpose} returned an unexpected shape`)
          return null
        }
        return {
          model: typeof json.model === 'string' ? json.model : TYPESAFE_MODEL,
          answers,
          inputTokens: typeof json.usage?.input_tokens === 'number' ? json.usage.input_tokens : 0,
          latencyMs: Date.now() - started,
        }
      } catch (error) {
        this.log.warn(`judge ${input.purpose} error: ${(error as Error).name}`)
        return null
      }
    }
    return null
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const probs = (v: unknown): v is Record<string, number> =>
  typeof v === 'object' && v !== null && Object.values(v).every(num)

/** 질문한 이름마다 꼴이 맞는 답이 있어야 한다 */
export function parseAnswers(raw: unknown, names: string[]): Record<string, JudgeAnswer> | null {
  if (typeof raw !== 'object' || raw === null) return null
  const out: Record<string, JudgeAnswer> = {}
  for (const name of names) {
    const a = (raw as Record<string, Record<string, unknown>>)[name]
    if (!a) return null
    if (a['type'] === 'noul' && num(a['noul'])) out[name] = { type: 'noul', noul: a['noul'] }
    else if (
      a['type'] === 'choice' &&
      typeof a['choice'] === 'string' &&
      num(a['confidence']) &&
      probs(a['probabilities'])
    )
      out[name] = {
        type: 'choice',
        choice: a['choice'],
        confidence: a['confidence'],
        probabilities: a['probabilities'],
      }
    else if (a['type'] === 'score' && num(a['score']) && num(a['confidence']) && probs(a['probabilities']))
      out[name] = {
        type: 'score',
        score: a['score'],
        confidence: a['confidence'],
        probabilities: a['probabilities'],
      }
    else return null
  }
  return out
}

/** 키가 없거나 scripted 환경: 늘 판정 없음 */
export class NoJudge implements Judge {
  available() {
    return false
  }
  judge() {
    return Promise.resolve(null)
  }
}
