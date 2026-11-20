import { Inject, Injectable } from '@nestjs/common'
import { requestContext } from '../../../shared/request-context/request-context.js'
import { sanitize } from '../domain/sanitize.js'
import { AUDIT_REPOSITORY, type AuditRepository } from './audit.repository.js'

export interface AuditEvent {
  action: string
  targetType: string
  targetId?: string | null
  before?: unknown
  after?: unknown
  actorId?: string | null
  actorEmail?: string | null
}

@Injectable()
export class AuditRecorder {
  constructor(@Inject(AUDIT_REPOSITORY) private readonly repository: AuditRepository) {}

  async record(event: AuditEvent): Promise<void> {
    const ctx = requestContext.get()
    await this.repository.append({
      action: event.action,
      targetType: event.targetType,
      targetId: event.targetId ?? null,
      before: event.before === undefined ? null : sanitize(event.before),
      after: event.after === undefined ? null : sanitize(event.after),
      actorId: event.actorId !== undefined ? event.actorId : (ctx?.actorId ?? null),
      actorEmail: event.actorEmail ?? null,
      traceId: ctx?.traceId ?? 'system',
      ip: ctx?.ip ?? null,
    })
  }
}
