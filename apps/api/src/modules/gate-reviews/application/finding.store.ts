import type { FindingEventKind as DomainEventKind, FindingStatus } from '../domain/finding.js'
import type { Severity } from '../domain/result.js'
import type { GroundRef } from '../domain/templates.js'
import type { Link } from '../domain/rev-body.js'

export const FINDING_STORE = Symbol('FINDING_STORE')

export type FindingEventKind = DomainEventKind | 'created' | 'updated' | 'reassigned'

export interface FindingRow {
  id: string
  reviewId: string
  no: number
  title: string
  body: string
  severity: Severity
  grounds: GroundRef[]
  checklistItemNos: number[]
  assigneeId: string
  dueOn: Date | null
  status: FindingStatus
  remindedAt: Date | null
  createdBy: string
  createdAt: Date
}

export interface FindingEventRow {
  findingId: string
  kind: FindingEventKind
  actorId: string
  note: string | null
  evidence: Link[]
  at: Date
}

/** 지적사항·이력 저장(data-model ReviewFinding, ReviewFindingEvent) */
export interface FindingStore {
  list(reviewId: string): Promise<FindingRow[]>
  get(reviewId: string, no: number): Promise<FindingRow | null>
  create(input: Omit<FindingRow, 'id' | 'status' | 'remindedAt' | 'createdAt'>): Promise<FindingRow>
  /** 기한 알림 선점 — 아직 안 알린 행만 표시하고, 표시했으면 true(겹친 실행·재시도에서 한 번만 알림) */
  claimReminder(id: string, at: Date): Promise<boolean>
  update(
    id: string,
    patch: Partial<
      Pick<
        FindingRow,
        | 'title'
        | 'body'
        | 'severity'
        | 'grounds'
        | 'checklistItemNos'
        | 'assigneeId'
        | 'dueOn'
        | 'status'
        | 'remindedAt'
      >
    >,
  ): Promise<FindingRow>
  addEvent(event: Omit<FindingEventRow, 'at'>): Promise<void>
  events(findingIds: readonly string[]): Promise<FindingEventRow[]>
  /** 기한이 이 날(포함) 이전이고 아직 열린, 알림을 보내지 않은 지적사항 */
  dueSoon(until: Date): Promise<(FindingRow & { code: string })[]>
}
