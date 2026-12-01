import { type DivisionCode, DIVISION_CODES, hasRole, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'

/** data-model ComplianceCampaign.name */
export const CAMPAIGN_NAME_MAX = 60
/** 회차 시작은 이 수만큼 끊어 연속 트랜잭션으로 만든다(research C16) */
export const START_CHUNK = 50

export type CampaignStatus = 'draft' | 'open' | 'closed'

function invalid(field: string, message: string): DomainError {
  return new DomainError('validation', message, { errors: [{ field, message }] })
}

export function checkCampaignName(name: string): string {
  const trimmed = name.trim()
  if (trimmed.length === 0 || trimmed.length > CAMPAIGN_NAME_MAX)
    throw invalid('name', `회차 이름은 1~${CAMPAIGN_NAME_MAX}자로 적어 주세요`)
  return trimmed
}

/** data-model ComplianceCampaign.dueOn: KST 날짜(YYYY-MM-DD) */
export function checkDueOn(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`)))
    throw invalid('dueOn', '마감일을 YYYY-MM-DD로 적어 주세요')
  return value
}

/** 사용자가 아키텍트로 배정된 부문 */
export function architectDivisions(actor: Subject): DivisionCode[] {
  return [
    ...new Set(
      actor.assignments.flatMap((a) => (a.role === 'architect' && a.divisionCode ? [a.divisionCode] : [])),
    ),
  ]
}

export function isDivisionArchitect(actor: Subject, division: DivisionCode): boolean {
  return actor.active && architectDivisions(actor).includes(division)
}

export function isDivisionMember(actor: Subject, division: DivisionCode, role: string): boolean {
  return actor.active && actor.assignments.some((a) => a.role === role && a.divisionCode === division)
}

/**
 * data-model ComplianceCampaign.divisionCodes: 1개 이상, 알려진 부문, 아키텍트가 만들면 자기 부문만(FR-005).
 * 관리자는 모든 부문.
 */
export function checkCampaignDivisions(actor: Subject, codes: readonly string[]): DivisionCode[] {
  const unique = [...new Set(codes)]
  if (unique.length === 0) throw invalid('divisionCodes', '대상 부문을 하나 이상 골라 주세요')
  if (unique.some((c) => !(DIVISION_CODES as readonly string[]).includes(c)))
    throw invalid('divisionCodes', '알 수 없는 부문입니다')
  const divisions = unique as DivisionCode[]
  if (hasRole(actor, 'admin')) return divisions
  const own = architectDivisions(actor)
  const foreign = divisions.filter((d) => !own.includes(d))
  if (foreign.length > 0)
    throw new DomainError(
      'forbidden',
      `아키텍트는 자기 부문만 회차 대상으로 할 수 있음: ${foreign.join(', ')}`,
    )
  return divisions
}

/** 회차를 고치거나 시작·종료할 수 있는 사람: 관리자, 또는 회차 대상 부문을 모두 맡은 아키텍트 */
export function canManageCampaign(actor: Subject, divisionCodes: readonly DivisionCode[]): boolean {
  if (!actor.active) return false
  if (hasRole(actor, 'admin')) return true
  const own = architectDivisions(actor)
  return divisionCodes.length > 0 && divisionCodes.every((d) => own.includes(d))
}

/** data-model ComplianceCampaign.status 전이: draft → open → closed(되돌리기 없음) */
export function checkCampaignTransition(from: CampaignStatus, to: CampaignStatus): void {
  const allowed: Record<CampaignStatus, CampaignStatus[]> = { draft: ['open'], open: ['closed'], closed: [] }
  if (!allowed[from].includes(to))
    throw new DomainError('conflict', `회차 상태를 ${from} → ${to}로 바꿀 수 없음`)
}

/** 대상 시스템(data-model ComplianceCampaignTarget.systemId): 사용 중이고 회차 대상 부문 소속 */
export function checkTarget(
  campaign: { divisionCodes: readonly DivisionCode[] },
  system: { name: string; divisionCode: DivisionCode; active: boolean },
): void {
  if (!system.active) throw invalid('systemId', `${system.name}: 사용 중지된 시스템입니다`)
  if (!campaign.divisionCodes.includes(system.divisionCode))
    throw invalid('systemId', `${system.name}: 회차 대상 부문의 시스템이 아닙니다`)
}
