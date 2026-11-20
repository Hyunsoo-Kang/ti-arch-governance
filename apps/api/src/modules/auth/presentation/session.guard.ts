import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { Request } from 'express'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { requestContext } from '../../../shared/request-context/request-context.js'
import { SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import { SessionService } from '../application/session.service.js'
import { IS_PUBLIC } from '../../../shared/authz/index.js'
import { SESSION_COOKIE } from './session-cookie.js'

export const PASSIVE_HEADER = 'x-passive'

function readCookie(req: Request): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined
  const value = cookies?.[SESSION_COOKIE]
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ])
    const req = context.switchToHttp().getRequest<Request>()
    const authenticated = await this.authenticate(req)
    if (authenticated || isPublic) return true
    throw new DomainError('unauthenticated', '세션 없음')
  }

  private async authenticate(req: Request): Promise<boolean> {
    const token = readCookie(req)
    if (!token) return false
    const passive = req.method === 'GET' && req.headers[PASSIVE_HEADER] === '1'
    const session = await this.sessions.resolve(token, passive)
    if (!session) return false
    const subject = await this.subjects.load(session.userId)
    if (!subject?.active) return false
    req.subject = subject
    req.sessionId = session.sessionId
    requestContext.setActor(subject.userId)
    return true
  }
}
