import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import type { ActionStatus } from '../domain/action.js'
import type { Link } from '../domain/cmp-body.js'

export type ActionEventKind = 'created' | 'updated' | 'resolved' | 'closed' | 'reopened' | 'reassigned'

export interface ActionRow {
  id: string
  assessmentId: string
  no: number
  title: string
  body: string
  itemKeys: string[]
  assigneeId: string
  dueOn: Date
  status: ActionStatus
  remindedAt: Date | null
  overdueAt: Date | null
  createdBy: string
  createdAt: Date
}

export interface ActionEventRow {
  actionId: string
  kind: ActionEventKind
  actorId: string
  note: string | null
  links: Link[]
  at: Date
}

/** 시정 조치·이력 저장(data-model ComplianceAction·ComplianceActionEvent) */
@Injectable()
export class ActionRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  list(assessmentId: string): Promise<ActionRow[]> {
    return this.db.client.complianceAction.findMany({ where: { assessmentId }, orderBy: { no: 'asc' } })
  }

  get(assessmentId: string, no: number): Promise<ActionRow | null> {
    return this.db.client.complianceAction.findUnique({ where: { assessmentId_no: { assessmentId, no } } })
  }

  create(
    input: Omit<ActionRow, 'id' | 'status' | 'remindedAt' | 'overdueAt' | 'createdAt'>,
  ): Promise<ActionRow> {
    return this.db.client.complianceAction.create({ data: input })
  }

  update(
    id: string,
    patch: Partial<
      Pick<
        ActionRow,
        'title' | 'body' | 'itemKeys' | 'assigneeId' | 'dueOn' | 'status' | 'remindedAt' | 'overdueAt'
      >
    >,
  ): Promise<ActionRow> {
    return this.db.client.complianceAction.update({ where: { id }, data: patch })
  }

  async addEvent(event: Omit<ActionEventRow, 'at'>): Promise<void> {
    await this.db.client.complianceActionEvent.create({ data: { ...event, links: [...event.links] } })
  }

  async events(actionIds: readonly string[]): Promise<ActionEventRow[]> {
    const rows = await this.db.client.complianceActionEvent.findMany({
      where: { actionId: { in: [...actionIds] } },
      orderBy: { at: 'asc' },
    })
    return rows.map((r) => ({ ...r, links: r.links as unknown as Link[] }))
  }
}
