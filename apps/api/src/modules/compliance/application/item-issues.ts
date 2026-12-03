import { type DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import type { ItemIssue } from '../domain/answers.js'

export function firstIssueError(issues: readonly ItemIssue[], fallback: string): DomainError {
  const first = issues[0]
  return invalidField(`items.${first?.key}.${first?.field}`, first?.message ?? fallback, { items: issues })
}
