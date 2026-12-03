import { invalidField } from '../../../shared/errors/domain-error.js'

export const REASON_MIN = 10
export const REASON_MAX = 2000

export function checkReason(reason: string, message: string): string {
  const text = reason.trim()
  if (text.length < REASON_MIN || text.length > REASON_MAX) throw invalidField('reason', message)
  return text
}
