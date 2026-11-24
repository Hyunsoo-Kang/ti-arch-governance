import { z } from 'zod'
import { DIVISION_CODES } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { stripMarkdown } from '../../../shared/text/markdown.js'

/** 리뷰 버전 본문(data-model rev@1, research R2) */
export const REV_SCHEMA = 'rev@1'
/** 커널 title(data-model "제목 ≤120, 기본 시스템 · 게이트") */
export const TITLE_MAX = 120
const SUMMARY_MAX = 20_000
export const TECHNOLOGIES_MAX = 30
const LINKS_MAX = 20
const EVIDENCE_MAX = 5
const NOTE_MAX = 2_000
const LINK_NAME_MAX = 80
const URL_MAX = 500
const PLAIN_SUMMARY_MAX = 300

export const linkSchema = z
  .object({
    name: z.string().trim().min(1).max(LINK_NAME_MAX),
    url: z
      .string()
      .trim()
      .max(URL_MAX)
      .regex(/^https?:\/\/\S+$/),
  })
  .strict()
export type Link = z.infer<typeof linkSchema>

export const ANSWERS = ['met', 'unmet', 'na'] as const
export type Answer = (typeof ANSWERS)[number]

/** data-model rev@1.answers */
export const answerSchema = z
  .object({
    itemNo: z.number().int().positive(),
    answer: z.enum(ANSWERS).nullable(),
    note: z.string().max(NOTE_MAX),
    evidence: z.array(linkSchema).max(EVIDENCE_MAX),
  })
  .strict()
export type AnswerRow = z.infer<typeof answerSchema>

/** data-model rev@1.summary·technologyIds·links·templates·answers. division은 시스템 소속 부문(검토 범위) */
export const revBodySchema = z
  .object({
    summary: z.string().max(SUMMARY_MAX),
    technologyIds: z.array(z.uuid()).max(TECHNOLOGIES_MAX),
    links: z.array(linkSchema).max(LINKS_MAX),
    templates: z.object({ checklistVersionId: z.uuid(), approvalLineVersionId: z.uuid() }).strict(),
    answers: z.array(answerSchema),
    division: z.enum(DIVISION_CODES),
  })
  .strict()
export type RevBody = z.infer<typeof revBodySchema>

export function parseBody(value: unknown): RevBody {
  return revBodySchema.parse(value)
}

function invalid(field: string, message: string): DomainError {
  return new DomainError('validation', message, { errors: [{ field, message }] })
}

export function checkTitle(title: string): string {
  const trimmed = title.trim()
  if (trimmed.length === 0 || trimmed.length > TITLE_MAX)
    throw invalid('title', `제목은 1~${TITLE_MAX}자로 적어 주세요`)
  return trimmed
}

/** 템플릿 항목 번호 집합에 맞춘 빈 응답(새 리뷰) 또는 기존 응답 맞춤(재리뷰, FR-028): 새 항목은 미응답, 사라진 항목은 버림 */
export function alignAnswers(answers: readonly AnswerRow[], itemNos: readonly number[]): AnswerRow[] {
  const byNo = new Map(answers.map((a) => [a.itemNo, a]))
  return itemNos.map((itemNo) => byNo.get(itemNo) ?? { itemNo, answer: null, note: '', evidence: [] })
}

/** 저장 입력 검증: 응답 항목 집합은 고정된 체크리스트 항목 집합과 같아야 한다 */
export function checkBody(input: unknown, itemNos: readonly number[]): RevBody {
  const parsed = revBodySchema.safeParse(input)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw invalid(issue?.path.join('.') || 'body', '입력값을 확인해 주세요')
  }
  const nos = parsed.data.answers.map((a) => a.itemNo)
  if (nos.length !== itemNos.length || nos.some((no, i) => no !== itemNos[i]))
    throw invalid('body.answers', '체크리스트 항목이 맞지 않습니다. 새로 고친 뒤 다시 저장해 주세요')
  return parsed.data
}

export function summaryOf(body: RevBody): string {
  return stripMarkdown(body.summary).slice(0, PLAIN_SUMMARY_MAX)
}

/** 검색용 글: 설계 요약 + 응답 설명 */
export function plainTextOf(body: RevBody): string {
  return [stripMarkdown(body.summary), ...body.answers.map((a) => a.note)].filter(Boolean).join('\n')
}

export interface AnswerSummary {
  met: number
  unmet: number
  na: number
  unanswered: number
}

export function answerSummary(answers: readonly AnswerRow[]): AnswerSummary {
  const count = (v: Answer | null) => answers.filter((a) => a.answer === v).length
  return { met: count('met'), unmet: count('unmet'), na: count('na'), unanswered: count(null) }
}
