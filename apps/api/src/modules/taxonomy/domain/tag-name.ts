import { DomainError } from '../../../shared/errors/domain-error.js'

const MAX = 50

export function normalizeTagName(raw: string): string {
  const name = raw.normalize('NFC').trim().replace(/^#+/, '').trim().replace(/\s+/g, ' ').toLowerCase()
  if (name.length < 1 || name.length > MAX)
    throw new DomainError('validation', `태그는 1~${MAX}자입니다`, {
      errors: [{ field: 'tags', message: `태그는 1~${MAX}자입니다` }],
    })
  return name
}

export function normalizeTagNames(raw: readonly string[]): string[] {
  return [...new Set(raw.map(normalizeTagName))]
}
