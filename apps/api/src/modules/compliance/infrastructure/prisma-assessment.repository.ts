import { Inject, Injectable } from '@nestjs/common'
import type { DivisionCode } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { Counts, Grade } from '../domain/score.js'

export interface AssessmentRow {
  artifactId: string
  systemId: string
  campaignId: string | null
  templateId: string
  assessorId: string
  selfCheckerId: string | null
  nextActionNo: number
  dueRemindedAt: Date | null
  discardedAt: Date | null
}

export interface ComplianceVersionRow {
  versionId: string
  templateVersionId: string
  lineVersionId: string
  selfSubmittedAt: Date | null
  selfSubmittedBy: string | null
  selfByArchitect: boolean
  rate: number | null
  grade: Grade | null
  counts: Counts | null
  approvedAt: Date | null
}

export interface SystemRow {
  id: string
  name: string
  active: boolean
  divisionCode: DivisionCode
  /** 시스템 고객사(053) — 그 고객사 기준선이 대조에 함께 든다 */
  clientId: string | null
}

export interface CitationRow {
  referenceId: string
  itemKey: string
  part: 'self' | 'judgment' | 'exception'
  target: 'version' | 'checklist' | 'finding'
  targetNo: number | null
}

export interface ResultRows {
  judgments: {
    itemKey: string
    value: 'compliant' | 'noncompliant' | 'exception' | 'na'
    required: boolean
  }[]
  grounds: { itemKey: string; groundArtifactId: string; groundVersionNo: number; groundItemNo: number }[]
  exceptions: {
    itemKey: string
    groundKey: string
    kind: 'adr' | 'own'
    adrArtifactId: string | null
    adrVersionNo: number | null
    reason: string | null
    expiresOn: Date | null
  }[]
}

const versionSelect = {
  versionId: true,
  templateVersionId: true,
  lineVersionId: true,
  selfSubmittedAt: true,
  selfSubmittedBy: true,
  selfByArchitect: true,
  rate: true,
  grade: true,
  counts: true,
  approvedAt: true,
} as const

/** 평가 행·버전 행·근거 항목·증빙 인용·승인 결과 행(data-model ComplianceAssessment 외) */
@Injectable()
export class AssessmentRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  /** 시스템(병합됐으면 남는 시스템으로 해석, 004 D10) */
  async system(id: string): Promise<SystemRow | null> {
    const fields = {
      id: true,
      name: true,
      active: true,
      clientId: true,
      division: { select: { code: true } },
    } as const
    const row = await this.db.client.system.findUnique({
      where: { id },
      select: { ...fields, mergedInto: { select: fields } },
    })
    if (!row) return null
    const target = row.mergedInto ?? row
    return {
      id: target.id,
      name: target.name,
      active: target.active,
      divisionCode: target.division.code as DivisionCode,
      clientId: target.clientId,
    }
  }

  async systemFamily(id: string): Promise<string[]> {
    const merged = await this.db.client.system.findMany({ where: { mergedIntoId: id }, select: { id: true } })
    return [id, ...merged.map((m) => m.id)]
  }

  async create(row: Omit<AssessmentRow, 'nextActionNo' | 'dueRemindedAt' | 'discardedAt'>): Promise<void> {
    await this.db.client.complianceAssessment.create({ data: row })
  }

  get(artifactId: string): Promise<AssessmentRow | null> {
    return this.db.client.complianceAssessment.findUnique({ where: { artifactId } })
  }

  /** (회차, 시스템)의 폐기되지 않은 평가 코드(병합 시스템 포함) */
  async existing(campaignId: string, systemIds: readonly string[]): Promise<string | null> {
    const row = await this.db.client.complianceAssessment.findFirst({
      where: { campaignId, systemId: { in: [...systemIds] }, discardedAt: null },
      select: { artifact: { select: { code: true } } },
    })
    return row?.artifact.code ?? null
  }

  async setAssignees(
    artifactId: string,
    patch: { assessorId?: string; selfCheckerId?: string | null },
  ): Promise<void> {
    await this.db.client.complianceAssessment.update({ where: { artifactId }, data: patch })
  }

  async discard(artifactId: string, at: Date): Promise<void> {
    await this.db.client.complianceAssessment.update({ where: { artifactId }, data: { discardedAt: at } })
  }

  async takeActionNo(artifactId: string): Promise<number> {
    const row = await this.db.client.complianceAssessment.update({
      where: { artifactId },
      data: { nextActionNo: { increment: 1 } },
      select: { nextActionNo: true },
    })
    return row.nextActionNo - 1
  }

  async createVersion(row: {
    versionId: string
    templateVersionId: string
    lineVersionId: string
    selfByArchitect: boolean
  }): Promise<void> {
    await this.db.client.complianceVersion.create({ data: row })
  }

  async version(versionId: string): Promise<ComplianceVersionRow | null> {
    const row = await this.db.client.complianceVersion.findUnique({
      where: { versionId },
      select: versionSelect,
    })
    return row ? { ...row, counts: row.counts as Counts | null } : null
  }

  async updateVersion(
    versionId: string,
    patch: Partial<
      Pick<
        ComplianceVersionRow,
        'selfSubmittedAt' | 'selfSubmittedBy' | 'selfByArchitect' | 'rate' | 'grade' | 'approvedAt'
      >
    > & { counts?: Counts | null },
  ): Promise<void> {
    const { counts, ...rest } = patch
    await this.db.client.complianceVersion.update({
      where: { versionId },
      data: { ...rest, ...(counts ? { counts: { ...counts } } : {}) },
    })
  }

  async replaceGroundItems(
    versionId: string,
    rows: readonly { referenceId: string; itemNo: number }[],
  ): Promise<void> {
    await this.db.client.complianceGroundItem.deleteMany({ where: { versionId } })
    if (rows.length > 0)
      await this.db.client.complianceGroundItem.createMany({
        data: rows.map((r) => ({ versionId, ...r })),
        skipDuplicates: true,
      })
  }

  async replaceCitations(versionId: string, rows: readonly CitationRow[]): Promise<void> {
    await this.db.client.complianceCitation.deleteMany({ where: { versionId } })
    if (rows.length > 0)
      await this.db.client.complianceCitation.createMany({ data: rows.map((r) => ({ versionId, ...r })) })
  }

  /** 승인 결과 조회용 행(research C12·C13). 같은 트랜잭션에서 한 번 쓴다 */
  async writeResults(assessmentId: string, versionId: string, rows: ResultRows): Promise<void> {
    if (rows.judgments.length > 0)
      await this.db.client.complianceJudgment.createMany({
        data: rows.judgments.map((j) => ({ versionId, ...j })),
      })
    if (rows.grounds.length > 0)
      await this.db.client.complianceJudgmentGround.createMany({
        data: rows.grounds.map((g) => ({ versionId, ...g })),
        skipDuplicates: true,
      })
    if (rows.exceptions.length > 0)
      await this.db.client.complianceException.createMany({
        data: rows.exceptions.map((e) => ({ assessmentId, versionId, ...e })),
      })
  }

  /** 같은 시스템(병합 포함)의 다른 평가 중 현재 승인본이 있는 가장 최근 것(승인 시각 순) */
  async previousApproved(
    systemIds: readonly string[],
    exceptArtifactId?: string,
  ): Promise<{ artifactId: string; code: string; versionNo: number; versionId: string } | null> {
    const rows = await this.db.client.complianceAssessment.findMany({
      where: {
        systemId: { in: [...systemIds] },
        discardedAt: null,
        ...(exceptArtifactId ? { artifactId: { not: exceptArtifactId } } : {}),
        artifact: { approvedVersionNo: { not: null }, lifecycle: 'active' },
      },
      select: {
        artifactId: true,
        artifact: {
          select: {
            code: true,
            approvedVersionNo: true,
            versions: {
              where: { status: { in: ['approved', 'waived'] } },
              select: { id: true, versionNo: true, approvedAt: true },
            },
          },
        },
      },
    })
    const candidates = rows.flatMap((r) => {
      const v = r.artifact.versions.find((x) => x.versionNo === r.artifact.approvedVersionNo)
      return v
        ? [
            {
              artifactId: r.artifactId,
              code: r.artifact.code,
              versionNo: v.versionNo,
              versionId: v.id,
              at: v.approvedAt?.getTime() ?? 0,
            },
          ]
        : []
    })
    candidates.sort((a, b) => b.at - a.at)
    const top = candidates[0]
    return top
      ? { artifactId: top.artifactId, code: top.code, versionNo: top.versionNo, versionId: top.versionId }
      : null
  }

  exceptionsOf(versionId: string) {
    return this.db.client.complianceException.findMany({ where: { versionId }, orderBy: { itemKey: 'asc' } })
  }
}
