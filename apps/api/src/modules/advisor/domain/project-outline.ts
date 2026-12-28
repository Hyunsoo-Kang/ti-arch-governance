import { OUTLINE_LIMITS } from '@tig/rules'
import { z } from 'zod'
import { invalidField } from '../../../shared/errors/domain-error.js'

/** 072 제안서 목차 한 줄. 앞에서부터 읽는 평평한 목록이고 단계(level)로 장·절·항을 나눈다 */
export interface OutlineRow {
  id: string
  level: number
  title: string
  /** 작성 요지: 여기에 무엇을 쓸지 */
  gist: string
  /** RFP가 정한 목차 그대로인 줄 */
  fromRfp: boolean
  /** 여기서 다루는 원칙 코드 */
  principles: string[]
}

export const OUTLINE_SCHEMA = 'outline@1'
export interface OutlineBody {
  schema: typeof OUTLINE_SCHEMA
  rows: OutlineRow[]
}

export const OUTLINE_DRAFT_SCHEMA = 'outline-draft@1'
export interface OutlineDraftBody {
  schema: typeof OUTLINE_DRAFT_SCHEMA
  rows: OutlineRow[]
  /** AI가 기댄 가정·확인할 점 */
  notes: string[]
  /** 문서에서 정해진 제안서 목차를 찾았는지 */
  tocFound: boolean
}

/** 초안이 이 시간 넘게 끝나지 않으면 멈춘 것으로 본다(함수 최대 300초) */
export const OUTLINE_DRAFT_STALE_MS = 330_000
/** 사람마다 하루에 부를 수 있는 수 */
export const OUTLINE_DRAFT_DAILY_LIMIT = 20

/** 저장할 줄 검사. 원칙 코드는 allowed(이 프로젝트에서 볼 수 있거나 이미 들어 있던 것)만 */
export function checkOutlineRows(rows: readonly OutlineRow[], allowed: ReadonlySet<string>): OutlineRow[] {
  if (rows.length > OUTLINE_LIMITS.rows)
    throw invalidField('rows', `목차는 ${OUTLINE_LIMITS.rows}줄까지입니다`)
  if (new Set(rows.map((r) => r.id)).size !== rows.length)
    throw invalidField('rows', '같은 줄이 두 번 있습니다')
  let previous = 0
  return rows.map((row) => {
    if (row.level > previous + 1) throw invalidField('rows', '목차 단계를 건너뛸 수 없습니다')
    previous = row.level
    const unknown = row.principles.find((code) => !allowed.has(code))
    if (unknown) throw invalidField('rows', `이 프로젝트의 원칙이 아닙니다: ${unknown}`)
    return {
      id: row.id,
      level: row.level,
      title: row.title.trim(),
      gist: row.gist.trim(),
      fromRfp: row.fromRfp,
      principles: [...new Set(row.principles)],
    }
  })
}

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max * 2)

export const outlineSubmission = z.object({
  tocFound: z.boolean().default(false),
  rows: z
    .array(
      z.object({
        level: z.number().int().min(1).max(OUTLINE_LIMITS.levels),
        title: text(OUTLINE_LIMITS.title),
        gist: text(OUTLINE_LIMITS.gist).default(''),
        fromRfp: z.boolean().default(false),
        principles: z.array(z.string().max(40)).default([]),
      }),
    )
    .max(OUTLINE_LIMITS.rows * 2)
    .default([]),
  notes: z.array(text(200)).max(8).default([]),
})
export type OutlineSubmission = z.infer<typeof outlineSubmission>

/** 저장 규칙에 맞춘다: 없는 원칙 코드를 버리고, 건너뛴 단계를 당기고, 길이를 자른다 */
export function cleanOutlineDraft(
  raw: OutlineSubmission,
  known: ReadonlySet<string>,
  hasDocument: boolean,
  /** 줄 id 앞머리. 초안마다 달라야 앞 목차의 내용이 새 줄에 붙지 않는다 */
  idPrefix = 'd',
): OutlineDraftBody {
  const tocFound = hasDocument && raw.tocFound
  let previous = 0
  const rows = raw.rows
    .filter((r) => r.title !== '')
    .slice(0, OUTLINE_LIMITS.rows)
    .map((r, i) => {
      const level = Math.min(r.level, previous + 1)
      previous = level
      return {
        id: `${idPrefix}${i + 1}`,
        level,
        title: r.title.slice(0, OUTLINE_LIMITS.title),
        gist: r.gist.slice(0, OUTLINE_LIMITS.gist),
        fromRfp: tocFound && r.fromRfp,
        principles: [...new Set(r.principles.filter((c) => known.has(c)))].slice(
          0,
          OUTLINE_LIMITS.principles,
        ),
      }
    })
  return { schema: OUTLINE_DRAFT_SCHEMA, rows, notes: raw.notes.filter(Boolean), tocFound }
}
