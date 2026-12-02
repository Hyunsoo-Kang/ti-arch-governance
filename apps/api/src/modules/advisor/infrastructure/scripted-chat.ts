import type { ChatRunInput } from '../application/ports.js'
import type { ScriptStep } from './scripted-model.js'

/** 채팅 각본(008 research R6): 도구 호출 순서와 흘릴 답 글 */
export interface ChatScript {
  steps: ScriptStep[]
  /** 흘릴 답. 함수면 지금까지의 도구 결과로 만든다 */
  answer: string | ((ctx: ChatScriptContext) => string)
  /** 조각 크기(글자)와 조각 사이 지연 */
  chunk?: number
  delayMs?: number
  /** 기본 제공자가 글 전에 실패(대체가 있으면 그쪽으로) */
  primaryFailure?: 'timeout' | 'provider_error'
  /** 글을 조금 흘린 뒤 실패 */
  failAfterText?: boolean
}

export interface ChatScriptContext {
  input: ChatRunInput
  question: string
  results: { tool: string; output: unknown }[]
}

type Hit = { citation: string; type: string; title: string }

const hitsOf = (ctx: ChatScriptContext): Hit[] =>
  ctx.results.flatMap((r) =>
    r.tool === 'search_artifacts' ? ((r.output as { items?: Hit[] }).items ?? []) : [],
  )

const techsOf = (ctx: ChatScriptContext) =>
  ctx.results.flatMap((r) =>
    r.tool === 'check_technologies'
      ? ((r.output as { results?: { name: string; verdict: string; item?: string | null }[] }).results ?? [])
      : [],
  )

const techWords = (text: string): string[] =>
  [...new Set(text.match(/[A-Za-z][A-Za-z0-9.+#-]{1,30}/g) ?? [])]
    .filter(
      (w) => !w.startsWith('scenario') && !/^(context|question|kind|ref|draft|artifact|true|false)$/.test(w),
    )
    .slice(0, 10)

/** 질문에 붙은 승인 맥락(`<context … ref="CODE@vN" draft="false">`) */
const approvedContext = (question: string): string[] =>
  [...question.matchAll(/<context kind="artifact" ref="([^"]+)" draft="false">/g)].flatMap((m) =>
    m[1] ? [m[1]] : [],
  )

function defaultAnswer(ctx: ChatScriptContext): string {
  const hits = hitsOf(ctx)
  const context = approvedContext(ctx.question)
  const lines: string[] = ['## 정리']
  for (const ref of context) lines.push(`지금 보고 있는 ${ref}의 결정과 근거를 함께 살펴봤습니다 ⟦${ref}⟧.`)
  for (const h of hits.slice(0, 3))
    lines.push(`- ${h.title}을(를) 이번 질문의 근거로 참고합니다 ⟦${h.citation}⟧`)
  for (const t of techsOf(ctx).slice(0, 2))
    lines.push(`- ${t.name}의 기준선 판정은 ${t.verdict}입니다${t.item ? ` ⟦${t.item}⟧` : ''}`)
  if (hits.length === 0 && context.length === 0)
    lines.push('승인된 근거를 찾지 못해 일반적인 안내만 드릴 수 있습니다.')
  lines.push('', '더 자세한 검토가 필요하면 새 권고를 요청하세요 ⟦의견⟧')
  return lines.join('\n')
}

export function defaultChat(input: ChatRunInput): ChatScript {
  const question = input.messages.at(-1)?.text ?? ''
  const words = techWords(question.replace(/<context[\s\S]*?<\/context>/g, ''))
  return {
    steps: [
      {
        tool: 'search_artifacts',
        input: { query: '', types: ['PRN', 'BSL', 'ADR', 'REV', 'CMP'], limit: 5 },
      },
      ...(words.length > 0 ? [{ tool: 'check_technologies', input: { names: words } }] : []),
    ],
    answer: defaultAnswer,
    chunk: 12,
    delayMs: 15,
  }
}

export const CHAT_SCENARIOS: Record<string, (input: ChatRunInput) => ChatScript> = {
  default: defaultChat,
  /** 조회하지 않은·없는·잘못된 인용을 섞는다(US2) */
  ungrounded: () => ({
    steps: [{ tool: 'search_artifacts', input: { query: '', types: ['PRN'], limit: 1 } }],
    answer: [
      '금융 부문은 이 기준선을 따라야 합니다. 배치 서버는 승인된 OS만 씁니다 ⟦BSL-TA-9999@v1 #1⟧',
      '',
      '이 결정은 이미 승인되었고 그룹의 모든 시스템에 예외 없이 적용됩니다 ⟦ADR-9999@v1⟧ ⟦아무거나⟧',
    ].join('\n'),
  }),
  'provider-down': (input) => ({ ...defaultChat(input), primaryFailure: 'provider_error' }),
  'provider-down-after-text': (input) => ({ ...defaultChat(input), failAfterText: true }),
  /** 멈춤 시험용: 천천히 흘린다 */
  slow: (input) => ({ ...defaultChat(input), chunk: 4, delayMs: 120 }),
}
