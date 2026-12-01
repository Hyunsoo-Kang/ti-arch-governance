import { Inject, Injectable } from '@nestjs/common'
import type { DivisionCode } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { CampaignStatus } from '../domain/campaign.js'

export interface CampaignRow {
  id: string
  name: string
  dueOn: Date
  templateId: string
  templateVersionId: string | null
  lineVersionId: string | null
  divisionCodes: DivisionCode[]
  status: CampaignStatus
  createdBy: string
  createdAt: Date
  startedAt: Date | null
  closedAt: Date | null
}

export interface TargetRow {
  campaignId: string
  systemId: string
  assessorId: string
  selfCheckerId: string | null
}

const select = {
  id: true,
  name: true,
  dueOn: true,
  templateId: true,
  templateVersionId: true,
  lineVersionId: true,
  divisionCodes: true,
  status: true,
  createdBy: true,
  createdAt: true,
  startedAt: true,
  closedAt: true,
} as const

const rowOf = (row: Omit<CampaignRow, 'divisionCodes'> & { divisionCodes: string[] }): CampaignRow => ({
  ...row,
  divisionCodes: row.divisionCodes as DivisionCode[],
})

/** 회차·대상 저장(data-model ComplianceCampaign·ComplianceCampaignTarget) */
@Injectable()
export class CampaignRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  async list(filter: {
    status?: CampaignStatus | undefined
    division?: string | undefined
  }): Promise<CampaignRow[]> {
    const rows = await this.db.client.complianceCampaign.findMany({
      where: {
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.division ? { divisionCodes: { has: filter.division } } : {}),
      },
      select,
      orderBy: { createdAt: 'desc' },
    })
    return rows.map(rowOf)
  }

  async get(id: string): Promise<CampaignRow | null> {
    const row = await this.db.client.complianceCampaign.findUnique({ where: { id }, select })
    return row ? rowOf(row) : null
  }

  async nameTaken(name: string, exceptId?: string): Promise<boolean> {
    const found = await this.db.client.complianceCampaign.findFirst({
      where: { name: { equals: name, mode: 'insensitive' }, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { id: true },
    })
    return found !== null
  }

  async create(input: {
    name: string
    dueOn: Date
    templateId: string
    divisionCodes: DivisionCode[]
    createdBy: string
  }): Promise<CampaignRow> {
    return rowOf(await this.db.client.complianceCampaign.create({ data: input, select }))
  }

  async update(
    id: string,
    patch: Partial<
      Pick<
        CampaignRow,
        | 'name'
        | 'dueOn'
        | 'templateId'
        | 'templateVersionId'
        | 'lineVersionId'
        | 'divisionCodes'
        | 'status'
        | 'startedAt'
        | 'closedAt'
      >
    >,
  ): Promise<CampaignRow> {
    return rowOf(await this.db.client.complianceCampaign.update({ where: { id }, data: patch, select }))
  }

  /** 회차별 대상 수(목록 화면) */
  async targetCounts(campaignIds: readonly string[]): Promise<Map<string, number>> {
    const rows = await this.db.client.complianceCampaignTarget.groupBy({
      by: ['campaignId'],
      where: { campaignId: { in: [...campaignIds] } },
      _count: { _all: true },
    })
    return new Map(rows.map((r) => [r.campaignId, r._count._all]))
  }

  targets(campaignId: string): Promise<TargetRow[]> {
    return this.db.client.complianceCampaignTarget.findMany({ where: { campaignId } })
  }

  async replaceTargets(campaignId: string, targets: readonly Omit<TargetRow, 'campaignId'>[]): Promise<void> {
    await this.db.client.complianceCampaignTarget.deleteMany({ where: { campaignId } })
    if (targets.length > 0)
      await this.db.client.complianceCampaignTarget.createMany({
        data: targets.map((t) => ({ campaignId, ...t })),
      })
  }

  async upsertTarget(target: TargetRow): Promise<void> {
    await this.db.client.complianceCampaignTarget.upsert({
      where: { campaignId_systemId: { campaignId: target.campaignId, systemId: target.systemId } },
      create: target,
      update: { assessorId: target.assessorId, selfCheckerId: target.selfCheckerId },
    })
  }

  /** 회차 평가의 상태별 건수와 대상별 평가 코드 */
  async assessments(campaignId: string) {
    return this.db.client.complianceAssessment.findMany({
      where: { campaignId },
      select: {
        systemId: true,
        discardedAt: true,
        artifact: {
          select: {
            code: true,
            approvedVersionNo: true,
            latestVersionNo: true,
            versions: {
              select: {
                versionNo: true,
                status: true,
                id: true,
                complianceVersion: { select: { selfSubmittedAt: true } },
              },
            },
          },
        },
      },
    })
  }
}
