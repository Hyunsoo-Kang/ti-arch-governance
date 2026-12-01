import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import { parseItems, parseStages, type Stage, type TemplateItem } from '../domain/templates.js'

export interface TemplateRow {
  id: string
  name: string
  description: string | null
  active: boolean
  nextItemNo: number
}

export interface TemplateVersionRow {
  id: string
  templateId: string
  versionNo: number
  items: TemplateItem[]
  passThreshold: number
  createdBy: string
  createdAt: Date
}

export interface LineVersionRow {
  id: string
  templateId: string
  versionNo: number
  stages: Stage[]
  createdBy: string
  createdAt: Date
}

const templateSelect = { id: true, name: true, description: true, active: true, nextItemNo: true } as const

const versionOf = (row: {
  id: string
  templateId: string
  versionNo: number
  items: unknown
  passThreshold: number
  createdBy: string
  createdAt: Date
}): TemplateVersionRow => ({ ...row, items: parseItems(row.items) })

const lineOf = (row: {
  id: string
  templateId: string
  versionNo: number
  stages: unknown
  createdBy: string
  createdAt: Date
}): LineVersionRow => ({ ...row, stages: parseStages(row.stages) })

/** 평가표·평가표 버전·결재선 틀 버전 저장(data-model ComplianceTemplate·…Version·ComplianceApprovalLineVersion) */
@Injectable()
export class TemplateRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  templates(): Promise<TemplateRow[]> {
    return this.db.client.complianceTemplate.findMany({
      select: templateSelect,
      orderBy: { createdAt: 'asc' },
    })
  }

  template(id: string): Promise<TemplateRow | null> {
    return this.db.client.complianceTemplate.findUnique({ where: { id }, select: templateSelect })
  }

  async nameTaken(name: string, exceptId?: string): Promise<boolean> {
    const found = await this.db.client.complianceTemplate.findFirst({
      where: { name: { equals: name, mode: 'insensitive' }, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { id: true },
    })
    return found !== null
  }

  create(input: { name: string; description: string | null }): Promise<TemplateRow> {
    return this.db.client.complianceTemplate.create({ data: input, select: templateSelect })
  }

  update(
    id: string,
    patch: Partial<Pick<TemplateRow, 'name' | 'description' | 'active' | 'nextItemNo'>>,
  ): Promise<TemplateRow> {
    return this.db.client.complianceTemplate.update({ where: { id }, data: patch, select: templateSelect })
  }

  async latestVersion(templateId: string): Promise<TemplateVersionRow | null> {
    const row = await this.db.client.complianceTemplateVersion.findFirst({
      where: { templateId },
      orderBy: { versionNo: 'desc' },
    })
    return row ? versionOf(row) : null
  }

  async version(id: string): Promise<TemplateVersionRow | null> {
    const row = await this.db.client.complianceTemplateVersion.findUnique({ where: { id } })
    return row ? versionOf(row) : null
  }

  async versionByNo(templateId: string, versionNo: number): Promise<TemplateVersionRow | null> {
    const row = await this.db.client.complianceTemplateVersion.findUnique({
      where: { templateId_versionNo: { templateId, versionNo } },
    })
    return row ? versionOf(row) : null
  }

  async versionNos(templateId: string): Promise<{ versionNo: number; createdAt: Date; createdBy: string }[]> {
    return this.db.client.complianceTemplateVersion.findMany({
      where: { templateId },
      select: { versionNo: true, createdAt: true, createdBy: true },
      orderBy: { versionNo: 'desc' },
    })
  }

  async publishVersion(
    templateId: string,
    items: readonly TemplateItem[],
    passThreshold: number,
    createdBy: string,
  ): Promise<TemplateVersionRow> {
    const latest = await this.latestVersion(templateId)
    const row = await this.db.client.complianceTemplateVersion.create({
      data: {
        templateId,
        versionNo: (latest?.versionNo ?? 0) + 1,
        items: items,
        passThreshold,
        createdBy,
      },
    })
    return versionOf(row)
  }

  async latestLine(templateId: string): Promise<LineVersionRow | null> {
    const row = await this.db.client.complianceApprovalLineVersion.findFirst({
      where: { templateId },
      orderBy: { versionNo: 'desc' },
    })
    return row ? lineOf(row) : null
  }

  async line(id: string): Promise<LineVersionRow | null> {
    const row = await this.db.client.complianceApprovalLineVersion.findUnique({ where: { id } })
    return row ? lineOf(row) : null
  }

  async publishLine(
    templateId: string,
    stages: readonly Stage[],
    createdBy: string,
  ): Promise<LineVersionRow> {
    const latest = await this.latestLine(templateId)
    const row = await this.db.client.complianceApprovalLineVersion.create({
      data: {
        templateId,
        versionNo: (latest?.versionNo ?? 0) + 1,
        stages: stages,
        createdBy,
      },
    })
    return lineOf(row)
  }

  /** 모든 평가표의 현재 버전(근거 변경 감지용) */
  async latestVersions(): Promise<(TemplateVersionRow & { name: string })[]> {
    const templates = await this.templates()
    const result: (TemplateVersionRow & { name: string })[] = []
    for (const t of templates) {
      const latest = await this.latestVersion(t.id)
      if (latest) result.push({ ...latest, name: t.name })
    }
    return result
  }
}
