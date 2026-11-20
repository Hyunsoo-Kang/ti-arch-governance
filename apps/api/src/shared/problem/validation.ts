import type { ValidationError } from '@nestjs/common'
import { DomainError, type FieldError } from '../errors/domain-error.js'

function flatten(errors: ValidationError[], parent = ''): FieldError[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property
    const own = Object.values(error.constraints ?? {}).map((message) => ({ field, message }))
    return [...own, ...flatten(error.children ?? [], field)]
  })
}

export function validationExceptionFactory(errors: ValidationError[]): DomainError {
  return new DomainError('validation', '입력 검증 실패', { errors: flatten(errors) })
}
