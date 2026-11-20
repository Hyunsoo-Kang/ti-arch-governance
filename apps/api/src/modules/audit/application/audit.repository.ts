import type { JsonValue } from '../domain/sanitize.js'

export interface AuditRecord {
  action: string
  targetType: string
  targetId: string | null
  before: JsonValue
  after: JsonValue
  actorId: string | null
  actorEmail: string | null
  traceId: string
  ip: string | null
}

export const AUDIT_REPOSITORY = Symbol('AUDIT_REPOSITORY')

export interface AuditRepository {
  append(record: AuditRecord): Promise<void>
}
