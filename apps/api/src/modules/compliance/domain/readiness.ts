import { JUDGMENT_NOTE_MIN, differingKeys } from './answers.js'
import type { CmpBody } from './cmp-body.js'
import { expiryProblem } from './exception.js'

export interface ReadinessItem {
  code: string
  message: string
  itemKeys?: string[]
}

export interface ReadinessInput {
  body: CmpBody
  /** 자가 점검 담당이 있는데 아직 제출하지 않았는지 */
  selfPending: boolean
  /** 미준수 항목마다 그 항목을 가진 시정 조치가 있는지 판정할 항목 키 집합 */
  actionItemKeys: ReadonlySet<string>
  retiredGrounds: readonly string[]
  today: string
}

/**
 * 결재 요청 전 사전 검사(FR-027). problems는 막고 warnings는 알리기만 한다.
 */
export function assessmentReadiness(input: ReadinessInput): {
  problems: ReadinessItem[]
  warnings: ReadinessItem[]
} {
  const { body } = input
  const keys = (pick: (item: CmpBody['items'][number]) => boolean) =>
    body.items.filter(pick).map((i) => i.key)
  const unjudged = keys((i) => i.judgment.value === null)
  const noteMissing = keys(
    (i) =>
      i.judgment.value !== null &&
      i.judgment.value !== 'compliant' &&
      i.judgment.note.trim().length < JUDGMENT_NOTE_MIN,
  )
  const exceptionMissing = keys((i) => i.judgment.value === 'exception' && !i.exception)
  const expiryInvalid = keys(
    (i) =>
      i.judgment.value === 'exception' &&
      i.exception?.kind === 'own' &&
      expiryProblem(i.exception.expiresOn, input.today) !== null,
  )
  const actionMissing = keys((i) => i.judgment.value === 'noncompliant' && !input.actionItemKeys.has(i.key))

  const problems: ReadinessItem[] = []
  if (input.selfPending)
    problems.push({ code: 'self-check-pending', message: '수행팀이 자가 점검을 아직 제출하지 않았습니다' })
  if (unjudged.length > 0)
    problems.push({ code: 'judgment-missing', message: '판정하지 않은 항목이 있습니다', itemKeys: unjudged })
  if (noteMissing.length > 0)
    problems.push({
      code: 'note-missing',
      message: `미준수·예외 승인·해당 없음 판정은 의견을 ${JUDGMENT_NOTE_MIN}자 이상 적어 주세요`,
      itemKeys: noteMissing,
    })
  if (exceptionMissing.length > 0)
    problems.push({
      code: 'exception-missing',
      message: '예외 승인 항목에 ADR 인용이나 자체 예외 사유·만료일이 필요합니다',
      itemKeys: exceptionMissing,
    })
  if (expiryInvalid.length > 0)
    problems.push({
      code: 'exception-expiry',
      message: '자체 예외 만료일은 승인일로부터 12개월 이내여야 합니다',
      itemKeys: expiryInvalid,
    })
  if (actionMissing.length > 0)
    problems.push({
      code: 'action-missing',
      message: '미준수 항목마다 시정 조치를 하나 이상 만들어 주세요',
      itemKeys: actionMissing,
    })
  if (input.retiredGrounds.length > 0)
    problems.push({
      code: 'grounds-retired',
      message: `대체·폐기된 근거·증빙이 있습니다: ${input.retiredGrounds.join(', ')}`,
    })

  const warnings: ReadinessItem[] = []
  if (body.technologies.length === 0)
    warnings.push({ code: 'technologies-empty', message: '사용 기술이 없어 기준선 대조를 하지 않았습니다' })
  const differ = differingKeys(body.items)
  if (differ.length > 0)
    warnings.push({
      code: 'self-differs',
      message: '자가 점검과 판정이 다른 항목이 있습니다',
      itemKeys: differ,
    })
  return { problems, warnings }
}
