import { TEMPLATE_ITEMS_MAX as ITEMS_MAX, TEMPLATE_STAGES_MAX as STAGES_MAX } from '@tig/rules'
import { z } from 'zod'
import { ARCHITECT_AREAS } from '../../../shared/authz/index.js'
import { invalidField } from '../../../shared/errors/domain-error.js'

/** data-model ComplianceTemplate.name·description */
export const TEMPLATE_NAME_MAX = 60
export const TEMPLATE_DESCRIPTION_MAX = 500
/** data-model ComplianceTemplateVersion.items */
const QUESTION_MAX = 500
const GUIDE_MAX = 1000
const ITEM_GROUNDS_MAX = 10
/** data-model ComplianceTemplateVersion.passThreshold(천분율) */
export const PASS_THRESHOLD_DEFAULT = 900
export const PASS_THRESHOLD_MIN = 500
export const PASS_THRESHOLD_MAX = 1000
/** data-model ComplianceApprovalLineVersion.stages */
const STAGE_NAME_MAX = 40

/**
 * 평가표 항목 근거(원칙·기준선 버전 인용). 원칙은 항목 번호가 없고, 기준선은 항목 번호가 선택이다.
 * 저장할 때 승인 버전으로 고정한다.
 */
export const groundRefSchema = z
  .object({
    code: z.string().regex(/^(PRN|BSL)(-(AA|TA|DA))?-\d{4,}$/),
    versionNo: z.number().int().positive(),
    itemNo: z.number().int().positive().optional(),
  })
  .strict()
  .refine((g) => g.itemNo === undefined || g.code.startsWith('BSL-'), {
    message: '항목 번호는 기준선에만 붙일 수 있습니다',
  })
export type GroundRef = z.infer<typeof groundRefSchema>

export const templateItemSchema = z
  .object({
    no: z.number().int().positive(),
    question: z.string().trim().min(1).max(QUESTION_MAX),
    guide: z.string().max(GUIDE_MAX).nullable(),
    required: z.boolean(),
    evidenceRequired: z.boolean(),
    area: z.enum(ARCHITECT_AREAS).nullable(),
    grounds: z.array(groundRefSchema).max(ITEM_GROUNDS_MAX),
  })
  .strict()
export type TemplateItem = z.infer<typeof templateItemSchema>

export const stageSchema = z
  .object({
    order: z.number().int().positive(),
    name: z.string().trim().min(1).max(STAGE_NAME_MAX),
    area: z.enum(ARCHITECT_AREAS).nullable(),
  })
  .strict()
export type Stage = z.infer<typeof stageSchema>

export function parseItems(value: unknown): TemplateItem[] {
  return z.array(templateItemSchema).parse(value)
}

export function parseStages(value: unknown): Stage[] {
  return z.array(stageSchema).parse(value)
}

/** 평가표 이름: 1~60자. 고유는 저장소가 대소문자 무시로 확인한다 */
export function checkTemplateName(name: string): string {
  const trimmed = name.trim()
  if (trimmed.length === 0 || trimmed.length > TEMPLATE_NAME_MAX)
    throw invalidField('name', `평가표 이름은 1~${TEMPLATE_NAME_MAX}자로 적어 주세요`)
  return trimmed
}

export function checkTemplateDescription(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  if (trimmed.length > TEMPLATE_DESCRIPTION_MAX)
    throw invalidField('description', `설명은 ${TEMPLATE_DESCRIPTION_MAX}자까지입니다`)
  return trimmed || null
}

/** 등급 기준값(천분율, FR-032): 500~1000, 기본 900 */
export function checkThreshold(value: number | undefined): number {
  const threshold = value ?? PASS_THRESHOLD_DEFAULT
  if (!Number.isInteger(threshold) || threshold < PASS_THRESHOLD_MIN || threshold > PASS_THRESHOLD_MAX)
    throw invalidField(
      'passThreshold',
      `등급 기준값은 ${PASS_THRESHOLD_MIN / 10}~${PASS_THRESHOLD_MAX / 10}%입니다`,
    )
  return threshold
}

export interface ItemInput {
  no?: number | undefined
  question: string
  guide?: string | null | undefined
  required: boolean
  evidenceRequired: boolean
  area?: TemplateItem['area'] | undefined
  grounds?: GroundRef[] | undefined
}

/**
 * 새 평가표 버전의 항목 번호를 매긴다(data-model ComplianceTemplate.nextItemNo, K-n). 기존 번호는 이전 버전에 있던 것만
 * 유지하고, 새 항목에는 다음 번호를 준다. 지운 번호는 다시 쓰지 않는다.
 */
export function numberItems(
  input: readonly ItemInput[],
  previousNos: readonly number[],
  nextItemNo: number,
): { items: TemplateItem[]; nextItemNo: number } {
  if (input.length === 0 || input.length > ITEMS_MAX)
    throw invalidField('items', `평가 항목은 1~${ITEMS_MAX}개여야 합니다`)
  const known = new Set(previousNos)
  const used = new Set<number>()
  let next = nextItemNo
  const items = input.map((item, index) => {
    let no = item.no
    if (no === undefined) no = next++
    else if (!known.has(no) || used.has(no))
      throw invalidField(`items.${index}.no`, '알 수 없는 항목 번호입니다')
    used.add(no)
    const parsed = templateItemSchema.safeParse({
      no,
      question: item.question,
      guide: item.guide?.trim() || null,
      required: item.required,
      evidenceRequired: item.evidenceRequired,
      area: item.area ?? null,
      grounds: item.grounds ?? [],
    })
    if (!parsed.success) throw invalidField(`items.${index}`, `${index + 1}번째 항목을 확인해 주세요`)
    return parsed.data
  })
  return { items, nextItemNo: next }
}

/** 결재선 틀 단계: 1~5개, 순서는 1..n으로 매긴다 */
export function numberStages(input: readonly { name: string; area: Stage['area'] }[]): Stage[] {
  if (input.length === 0 || input.length > STAGES_MAX)
    throw invalidField('stages', `결재 단계는 1~${STAGES_MAX}개여야 합니다`)
  return input.map((stage, index) => {
    const parsed = stageSchema.safeParse({ order: index + 1, name: stage.name, area: stage.area })
    if (!parsed.success) throw invalidField(`stages.${index}`, `${index + 1}단계를 확인해 주세요`)
    return parsed.data
  })
}

/** 근거 키(같은 원칙·기준선 항목 맞춤, research C8): 원칙은 코드, 기준선은 코드#항목 */
export const groundKeyOf = (g: { code: string; itemNo?: number | undefined }): string =>
  g.itemNo === undefined ? g.code : `${g.code}#${g.itemNo}`

export const groundText = (g: GroundRef): string =>
  `${g.code}@v${g.versionNo}${g.itemNo !== undefined ? ` #${g.itemNo}` : ''}`

/** `BSL-TA-0003@v2 #7` → GroundRef */
export function parseGroundCitation(citation: string): GroundRef | null {
  const match = /^((?:PRN|BSL)(?:-(?:AA|TA|DA))?-\d{4,})@v(\d+)(?: #(\d+))?$/.exec(citation)
  if (!match?.[1] || !match[2]) return null
  return {
    code: match[1],
    versionNo: Number(match[2]),
    ...(match[3] ? { itemNo: Number(match[3]) } : {}),
  }
}

export { ITEMS_MAX, STAGES_MAX }
