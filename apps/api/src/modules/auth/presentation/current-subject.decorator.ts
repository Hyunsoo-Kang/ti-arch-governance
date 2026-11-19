import { createParamDecorator, type ExecutionContext } from '@nestjs/common'
import type { Request } from 'express'
import { DomainError } from '../../../shared/errors/domain-error'
import type { Subject } from '../domain/subject'

export const CurrentSubject = createParamDecorator((_data: unknown, context: ExecutionContext): Subject => {
  const subject = context.switchToHttp().getRequest<Request>().subject
  if (!subject) throw new DomainError('unauthenticated', '세션 없음')
  return subject
})
