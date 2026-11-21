import { DomainError } from '../../../shared/errors/domain-error.js'

const CODE = /^[a-z][a-z0-9-]{1,39}$/
const LABEL_MAX = 50

export interface TermState {
  id: string
  active: boolean
}

function invalid(field: string, message: string): DomainError {
  return new DomainError('validation', message, { errors: [{ field, message }] })
}

export function validateTermCode(code: string): string {
  if (!CODE.test(code)) throw invalid('code', '코드는 영문 소문자로 시작하는 2~40자(소문자·숫자·-)입니다')
  return code
}

export function normalizeLabel(label: string): string {
  const trimmed = label.trim().replace(/\s+/g, ' ')
  if (trimmed.length < 1 || trimmed.length > LABEL_MAX)
    throw invalid('label', `이름은 1~${LABEL_MAX}자입니다`)
  return trimmed
}

export function ensureSelectable(
  terms: readonly TermState[],
  requested: readonly string[],
  current: readonly string[],
): void {
  const byId = new Map(terms.map((t) => [t.id, t]))
  for (const id of requested) {
    const term = byId.get(id)
    if (!term) throw invalid('termIds', '없는 분류입니다')
    if (!term.active && !current.includes(id))
      throw invalid('termIds', '사용 중지된 분류는 새로 지정할 수 없습니다')
  }
}
