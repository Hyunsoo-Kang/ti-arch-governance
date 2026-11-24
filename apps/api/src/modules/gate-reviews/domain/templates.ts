import { z } from 'zod'
import { ARCHITECT_AREAS } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'

/** data-model ReviewGate.name */
export const GATE_NAME_MAX = 40
export const GATE_DESCRIPTION_MAX = 500
/** data-model ReviewChecklistVersion.items */
export const ITEMS_MAX = 50
const QUESTION_MAX = 500
const GUIDE_MAX = 1000
const ITEM_GROUNDS_MAX = 10
/** data-model ReviewApprovalLineVersion.stages */
export const STAGES_MAX = 5
const STAGE_NAME_MAX = 40

/** 산출물 버전 인용(원칙·기준선 항목·ADR). 만들 때 승인 버전으로 고정한다 */
export const groundRefSchema = z
  .object({
    code: z.string().regex(/^(PRN|BSL|ADR)(-(AA|TA|DA))?-\d{4,}$/),
    versionNo: z.number().int().positive(),
    itemNo: z.number().int().positive().optional(),
  })
  .strict()
export type GroundRef = z.infer<typeof groundRefSchema>

export const checklistItemSchema = z
  .object({
    no: z.number().int().positive(),
    question: z.string().trim().min(1).max(QUESTION_MAX),
    guide: z.string().max(GUIDE_MAX).nullable(),
    required: z.boolean(),
    evidenceRequired: z.boolean(),
    grounds: z.array(groundRefSchema).max(ITEM_GROUNDS_MAX),
  })
  .strict()
export type ChecklistItem = z.infer<typeof checklistItemSchema>

export const stageSchema = z
  .object({
    order: z.number().int().positive(),
    name: z.string().trim().min(1).max(STAGE_NAME_MAX),
    area: z.enum(ARCHITECT_AREAS).nullable(),
  })
  .strict()
export type Stage = z.infer<typeof stageSchema>

export function parseItems(value: unknown): ChecklistItem[] {
  return z.array(checklistItemSchema).parse(value)
}

export function parseStages(value: unknown): Stage[] {
  return z.array(stageSchema).parse(value)
}

function invalid(field: string, message: string): DomainError {
  return new DomainError('validation', message, { errors: [{ field, message }] })
}

export function checkGateName(name: string): string {
  const trimmed = name.trim()
  if (trimmed.length === 0 || trimmed.length > GATE_NAME_MAX)
    throw invalid('name', `게이트 이름은 1~${GATE_NAME_MAX}자로 적어 주세요`)
  return trimmed
}

export interface ItemInput {
  no?: number | undefined
  question: string
  guide?: string | null | undefined
  required: boolean
  evidenceRequired: boolean
  grounds?: GroundRef[] | undefined
}

/**
 * 새 템플릿 버전의 항목 번호를 매긴다(data-model ReviewGate.nextItemNo). 기존 번호는 이전 버전에 있던 것만 유지하고,
 * 새 항목에는 다음 번호를 준다. 지운 번호는 다시 쓰지 않는다.
 */
export function numberItems(
  input: readonly ItemInput[],
  previousNos: readonly number[],
  nextItemNo: number,
): { items: ChecklistItem[]; nextItemNo: number } {
  if (input.length === 0 || input.length > ITEMS_MAX)
    throw invalid('items', `체크리스트 항목은 1~${ITEMS_MAX}개여야 합니다`)
  const known = new Set(previousNos)
  const used = new Set<number>()
  let next = nextItemNo
  const items = input.map((item, index) => {
    let no = item.no
    if (no === undefined) no = next++
    else if (!known.has(no) || used.has(no)) throw invalid(`items.${index}.no`, '알 수 없는 항목 번호입니다')
    used.add(no)
    const parsed = checklistItemSchema.safeParse({
      no,
      question: item.question,
      guide: item.guide?.trim() || null,
      required: item.required,
      evidenceRequired: item.evidenceRequired,
      grounds: item.grounds ?? [],
    })
    if (!parsed.success) throw invalid(`items.${index}`, `${index + 1}번째 항목을 확인해 주세요`)
    return parsed.data
  })
  return { items, nextItemNo: next }
}

/** 결재선 틀 단계: 1~5개, 순서는 1..n으로 매긴다 */
export function numberStages(input: readonly { name: string; area: Stage['area'] }[]): Stage[] {
  if (input.length === 0 || input.length > STAGES_MAX)
    throw invalid('stages', `결재 단계는 1~${STAGES_MAX}개여야 합니다`)
  return input.map((stage, index) => {
    const parsed = stageSchema.safeParse({ order: index + 1, name: stage.name, area: stage.area })
    if (!parsed.success) throw invalid(`stages.${index}`, `${index + 1}단계를 확인해 주세요`)
    return parsed.data
  })
}
