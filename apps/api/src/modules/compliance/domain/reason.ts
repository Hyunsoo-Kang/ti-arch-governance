import { REASON_MIN, REASON_MAX } from '@tig/rules'
import { invalidField } from '../../../shared/errors/domain-error.js'

export function checkReason(reason: string, message: string): string {
  const text = reason.trim()
  if (text.length < REASON_MIN || text.length > REASON_MAX) throw invalidField('reason', message)
  return text
}

export { REASON_MIN, REASON_MAX }
