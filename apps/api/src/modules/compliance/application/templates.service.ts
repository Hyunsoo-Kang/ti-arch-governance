import { Inject, Injectable } from '@nestjs/common'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import {
  checkTemplateDescription,
  checkTemplateName,
  checkThreshold,
  type ItemInput,
  numberItems,
  numberStages,
  type Stage,
} from '../domain/templates.js'
import {
  type LineVersionRow,
  TemplateRepository,
  type TemplateRow,
  type TemplateVersionRow,
} from '../infrastructure/prisma-template.repository.js'
import { Grounds } from './grounds.js'

export interface TemplateInput {
  name: string
  description?: string | null | undefined
  items: readonly ItemInput[]
  passThreshold?: number | undefined
  stages: readonly { name: string; area: Stage['area'] }[]
}

/**
 * 평가표·결재선 틀(US9, FR-001~FR-004, research C1·C19). 관리자·아키텍트가 고친다. 저장은 승인 없이 새 버전이고,
 * 평가표는 지우지 않고 사용 중지만 한다. 이미 시작한 회차·평가는 고정된 버전을 계속 쓴다.
 */
@Injectable()
export class TemplatesService {
  constructor(
    @Inject(TemplateRepository) private readonly templates: TemplateRepository,
    @Inject(Grounds) private readonly grounds: Grounds,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async list() {
    const rows = await this.templates.templates()
    return Promise.all(rows.map((row) => this.view(row)))
  }

  async require(id: string): Promise<TemplateRow> {
    const row = await this.templates.template(id)
    if (!row) throw new DomainError('not-found', '평가표 없음')
    return row
  }

  async get(id: string, versionNo?: number) {
    return this.view(await this.require(id), versionNo)
  }

  /** 회차·수시 평가가 쓰는 현재 버전(사용 중 평가표만) */
  async current(
    id: string,
  ): Promise<{ template: TemplateRow; version: TemplateVersionRow; line: LineVersionRow }> {
    const template = await this.templates.template(id)
    if (!template?.active)
      throw new DomainError('validation', '사용 중인 평가표를 골라 주세요', {
        errors: [{ field: 'templateId', message: '사용 중인 평가표를 골라 주세요' }],
      })
    const version = await this.templates.latestVersion(id)
    const line = await this.templates.latestLine(id)
    if (!version || !line) throw new DomainError('conflict', '평가표에 항목·결재선 틀이 없음')
    return { template, version, line }
  }

  create(actor: Subject, input: TemplateInput) {
    requireAdmin(actor, 'compliance.template.edit')
    return this.db.transaction(async () => {
      const name = await this.uniqueName(input.name)
      const template = await this.templates.create({
        name,
        description: checkTemplateDescription(input.description),
      })
      await this.record('cmp_template.created', template.id, { name })
      await this.publishItems(actor, template, input.items, input.passThreshold)
      await this.publishStages(actor, template.id, input.stages)
      return this.view(await this.require(template.id))
    })
  }

  update(
    actor: Subject,
    id: string,
    input: {
      name?: string | undefined
      description?: string | null | undefined
      active?: boolean | undefined
    },
  ) {
    requireAdmin(actor, 'compliance.template.edit')
    return this.db.transaction(async () => {
      const before = await this.require(id)
      const row = await this.templates.update(id, {
        ...(input.name !== undefined ? { name: await this.uniqueName(input.name, id) } : {}),
        ...(input.description !== undefined
          ? { description: checkTemplateDescription(input.description) }
          : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      })
      await this.record(
        before.active && input.active === false ? 'cmp_template.deactivated' : 'cmp_template.updated',
        id,
        row,
        before,
      )
      return this.view(row)
    })
  }

  publish(actor: Subject, id: string, items: readonly ItemInput[], passThreshold?: number) {
    requireAdmin(actor, 'compliance.template.edit')
    return this.db.transaction(async () => {
      const template = await this.require(id)
      const version = await this.publishItems(actor, template, items, passThreshold)
      return this.versionView(version)
    })
  }

  publishLine(actor: Subject, id: string, stages: readonly { name: string; area: Stage['area'] }[]) {
    requireAdmin(actor, 'compliance.template.edit')
    return this.db.transaction(async () => {
      await this.require(id)
      return this.publishStages(actor, id, stages)
    })
  }

  async versionView(version: TemplateVersionRow) {
    return {
      id: version.id,
      templateId: version.templateId,
      versionNo: version.versionNo,
      passThreshold: version.passThreshold,
      createdAt: version.createdAt,
      items: await Promise.all(
        version.items.map(async (item) => {
          const grounds = await this.grounds.views(item.grounds)
          return { ...item, grounds, groundChanged: grounds.some((g) => g.retired) }
        }),
      ),
    }
  }

  private async view(row: TemplateRow, versionNo?: number) {
    const version =
      versionNo === undefined
        ? await this.templates.latestVersion(row.id)
        : await this.templates.versionByNo(row.id, versionNo)
    if (!version) throw new DomainError('not-found', '평가표 버전 없음')
    const line = await this.templates.latestLine(row.id)
    if (!line) throw new DomainError('not-found', '결재선 틀 없음')
    const versionView = await this.versionView(version)
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      active: row.active,
      version: versionView,
      approvalLine: line,
      groundChanged: versionView.items.some((i) => i.groundChanged),
      versions: await this.templates.versionNos(row.id),
    }
  }

  private async publishItems(
    actor: Subject,
    template: TemplateRow,
    input: readonly ItemInput[],
    passThreshold: number | undefined,
  ): Promise<TemplateVersionRow> {
    const previous = await this.templates.latestVersion(template.id)
    const { items, nextItemNo } = numberItems(
      input,
      previous?.items.map((i) => i.no) ?? [],
      template.nextItemNo,
    )
    const keep = previous?.items.flatMap((i) => i.grounds) ?? []
    for (const [index, item] of items.entries())
      item.grounds = await this.grounds.check(`items.${index}.grounds`, item.grounds, keep)
    const threshold = checkThreshold(passThreshold ?? previous?.passThreshold)
    const row = await this.templates.publishVersion(template.id, items, threshold, actor.userId)
    await this.templates.update(template.id, { nextItemNo })
    await this.record('cmp_template.published', template.id, {
      versionNo: row.versionNo,
      items: items.length,
      passThreshold: threshold,
    })
    return row
  }

  private async publishStages(
    actor: Subject,
    templateId: string,
    input: readonly { name: string; area: Stage['area'] }[],
  ): Promise<LineVersionRow> {
    const row = await this.templates.publishLine(templateId, numberStages(input), actor.userId)
    await this.record('cmp_approval_line.published', templateId, {
      versionNo: row.versionNo,
      stages: row.stages,
    })
    return row
  }

  private async uniqueName(name: string, exceptId?: string): Promise<string> {
    const checked = checkTemplateName(name)
    if (await this.templates.nameTaken(checked, exceptId))
      throw new DomainError('conflict', '같은 이름의 평가표가 있음', {
        errors: [{ field: 'name', message: '같은 이름의 평가표가 이미 있습니다' }],
      })
    return checked
  }

  private record(action: string, targetId: string, after: unknown, before?: unknown) {
    return this.audit.record({ action, targetType: 'compliance_template', targetId, before, after })
  }
}
