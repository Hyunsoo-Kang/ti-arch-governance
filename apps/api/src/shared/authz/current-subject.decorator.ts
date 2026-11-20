import { createParamDecorator, type ExecutionContext } from '@nestjs/common'
import type { Request } from 'express'
import { DomainError } from '../errors/domain-error.js'
import type { Subject } from './subject.js'

export const CurrentSubject = createParamDecorator((_data: unknown, context: ExecutionContext): Subject => {
  const subject = context.switchToHttp().getRequest<Request>().subject
  if (!subject) throw new DomainError('unauthenticated', '세션 없음')
  return subject
})
