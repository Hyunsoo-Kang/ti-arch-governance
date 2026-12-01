import { Inject, Injectable } from '@nestjs/common'
import { hasRole, requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import {
  canManageCampaign,
  checkCampaignDivisions,
  checkCampaignName,
  checkCampaignTransition,
  checkDueOn,
  checkTarget,
  isDivisionArchitect,
  isDivisionMember,
  START_CHUNK,
} from '../domain/campaign.js'
import { AssessmentRepository, type SystemRow } from '../infrastructure/prisma-assessment.repository.js'
import { CampaignRepository, type CampaignRow } from '../infrastructure/prisma-campaign.repository.js'
import { TemplateRepository } from '../infrastructure/prisma-template.repository.js'
import { seesDivision, seesProgressOnly } from './access.js'
import { AssessmentWriter } from './assessment-writer.js'
import { stageOf } from './stage.js'
import { TemplatesService } from './templates.service.js'

export interface TargetInput {
  systemId: string
  assessorId: string
  selfCheckerId?: string | null | undefined
}

export interface CampaignInput {
  name?: string | undefined
  dueOn?: string | undefined
  templateId?: string | undefined
  divisionCodes?: string[] | undefined
  targets?: TargetInput[] | undefined
}

export interface StartResult {
  created: { systemId: string; code: string }[]
  skipped: { systemId: string; code: string; reason: 'exists' | 'inactive' }[]
}

function invalid(field: string, message: string): DomainError {
  return new DomainError('validation', message, { errors: [{ field, message }] })
}

const dateOf = (value: string): Date => new Date(`${checkDueOn(value)}T00:00:00.000Z`)
const dayText = (date: Date): string => date.toISOString().slice(0, 10)

/**
 * 평가 회차와 배정(US1, FR-005~FR-009, research C16). 시작하면 대상마다 평가를 만든다. 대상 하나가 트랜잭션 하나이고,
 * START_CHUNK 단위로 끊어 처리하며, 이미 평가가 있는 대상은 건너뛰므로 다시 시작해도 안전하다(멱등).
 */
@Injectable()
export class CampaignsService {
  constructor(
    @Inject(CampaignRepository) private readonly campaigns: CampaignRepository,
    @Inject(AssessmentRepository) private readonly assessments: AssessmentRepository,
    @Inject(TemplateRepository) private readonly templateRows: TemplateRepository,
    @Inject(TemplatesService) private readonly templates: TemplatesService,
    @Inject(AssessmentWriter) private readonly writer: AssessmentWriter,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
    @Inject(Database) private readonly db: Database,
  ) {}

  async list(
    actor: Subject,
    filter: { status?: CampaignRow['status'] | undefined; division?: string | undefined },
  ) {
    const rows = (await this.campaigns.list(filter)).filter((c) =>
      c.divisionCodes.some((d) => seesDivision(actor, d)),
    )
    const counts = await this.campaigns.targetCounts(rows.map((r) => r.id))
    return Promise.all(
      rows.map(async (row) => ({
        ...(await this.view(actor, row, false)),
        targetCount: counts.get(row.id) ?? 0,
      })),
    )
  }

  async get(actor: Subject, id: string) {
    const row = await this.require(id)
    if (!row.divisionCodes.some((d) => seesDivision(actor, d)))
      throw new DomainError('forbidden', '이 회차를 볼 권한 없음')
    return this.view(actor, row, true)
  }

  async require(id: string): Promise<CampaignRow> {
    const row = await this.campaigns.get(id)
    if (!row) throw new DomainError('not-found', '회차 없음')
    return row
  }

  async create(actor: Subject, input: CampaignInput) {
    requireAdmin(actor, 'compliance.campaign.manage')
    return this.db.transaction(async () => {
      if (!input.name || !input.dueOn || !input.templateId || !input.divisionCodes)
        throw invalid('name', '이름·마감일·평가표·대상 부문을 모두 적어 주세요')
      const name = await this.uniqueName(input.name)
      const divisionCodes = checkCampaignDivisions(actor, input.divisionCodes)
      await this.templates.current(input.templateId)
      const row = await this.campaigns.create({
        name,
        dueOn: dateOf(input.dueOn),
        templateId: input.templateId,
        divisionCodes,
        createdBy: actor.userId,
      })
      if (input.targets)
        await this.campaigns.replaceTargets(row.id, await this.checkTargets(row, input.targets))
      await this.record('cmp_campaign.created', row.id, { name, divisionCodes, templateId: input.templateId })
      return this.view(actor, row, true)
    })
  }

  /** 고치기: 준비 중이면 전부, 진행 중이면 이름·마감일만(종료 후 불가) */
  async update(actor: Subject, id: string, input: CampaignInput) {
    return this.db.transaction(async () => {
      const before = await this.manageable(actor, id)
      if (before.status === 'closed') throw new DomainError('conflict', '종료된 회차는 고칠 수 없음')
      const draftOnly =
        input.templateId !== undefined || input.divisionCodes !== undefined || input.targets !== undefined
      if (before.status !== 'draft' && draftOnly)
        throw new DomainError('conflict', '진행 중인 회차는 이름·마감일만 바꿀 수 있음')
      if (input.templateId !== undefined) await this.templates.current(input.templateId)
      const row = await this.campaigns.update(id, {
        ...(input.name !== undefined ? { name: await this.uniqueName(input.name, id) } : {}),
        ...(input.dueOn !== undefined ? { dueOn: dateOf(input.dueOn) } : {}),
        ...(input.templateId !== undefined ? { templateId: input.templateId } : {}),
        ...(input.divisionCodes !== undefined
          ? { divisionCodes: checkCampaignDivisions(actor, input.divisionCodes) }
          : {}),
      })
      if (input.targets) await this.campaigns.replaceTargets(id, await this.checkTargets(row, input.targets))
      await this.record(
        'cmp_campaign.updated',
        id,
        { ...input },
        { name: before.name, dueOn: dayText(before.dueOn) },
      )
      return this.view(actor, row, true)
    })
  }

  /** 시작(FR-006·FR-007): 평가표·결재선 틀 버전을 고정하고 대상마다 평가를 만든다. 진행 중이면 남은 대상만 만든다 */
  async start(actor: Subject, id: string): Promise<StartResult> {
    let campaign = await this.manageable(actor, id)
    if (campaign.status === 'closed') throw new DomainError('conflict', '종료된 회차')
    const targets = await this.campaigns.targets(id)
    if (targets.length === 0) throw invalid('targets', '대상 시스템을 하나 이상 넣어 주세요')
    if (campaign.status === 'draft') {
      checkCampaignTransition('draft', 'open')
      const { version, line } = await this.templates.current(campaign.templateId)
      campaign = await this.db.transaction(async () => {
        const row = await this.campaigns.update(id, {
          status: 'open',
          startedAt: new Date(),
          templateVersionId: version.id,
          lineVersionId: line.id,
        })
        await this.record('cmp_campaign.started', id, {
          templateVersionNo: version.versionNo,
          approvalLineVersionNo: line.versionNo,
          targets: targets.length,
        })
        return row
      })
    }
    return this.createFor(campaign, targets)
  }

  /** 대상 더하기: 준비 중이면 목록에만, 진행 중이면 그 대상만 회차 고정 버전으로 평가를 만든다 */
  async addTargets(actor: Subject, id: string, input: readonly TargetInput[]): Promise<StartResult> {
    const campaign = await this.manageable(actor, id)
    if (campaign.status === 'closed') throw new DomainError('conflict', '종료된 회차에는 대상을 더할 수 없음')
    const checked = await this.checkTargets(campaign, input)
    await this.db.transaction(async () => {
      for (const t of checked) await this.campaigns.upsertTarget({ campaignId: id, ...t })
      await this.record('cmp_campaign.target_added', id, { systemIds: checked.map((t) => t.systemId) })
    })
    if (campaign.status !== 'open') return { created: [], skipped: [] }
    return this.createFor(
      campaign,
      checked.map((t) => ({ campaignId: id, ...t })),
    )
  }

  /** 종료(관리자): 미승인 평가는 계속 진행할 수 있다 */
  async close(actor: Subject, id: string): Promise<void> {
    if (!hasRole(actor, 'admin') || !actor.active)
      throw new DomainError('forbidden', '관리자만 회차를 종료할 수 있음')
    await this.db.transaction(async () => {
      const row = await this.require(id)
      checkCampaignTransition(row.status, 'closed')
      await this.campaigns.update(id, { status: 'closed', closedAt: new Date() })
      await this.record('cmp_campaign.closed', id, { name: row.name })
    })
  }

  /** 수시 평가(FR-008): 시스템 부문 아키텍트, 회차 없음, 고유 제약 없음 */
  async createAdhoc(
    actor: Subject,
    input: {
      systemId: string
      templateId: string
      selfCheckerId?: string | null | undefined
      title?: string | undefined
    },
  ): Promise<{ code: string }> {
    const system = await this.writer.requireSystem(input.systemId)
    if (!isDivisionArchitect(actor, system.divisionCode))
      throw new DomainError('forbidden', '시스템 부문 아키텍트만 수시 평가를 만들 수 있음')
    if (!system.active) throw invalid('systemId', '사용 중지된 시스템으로는 평가를 만들 수 없습니다')
    const { template, version, line } = await this.templates.current(input.templateId)
    return this.writer.create({
      system,
      campaign: null,
      templateId: template.id,
      templateVersion: version,
      line,
      assessorId: actor.userId,
      selfCheckerId: input.selfCheckerId ?? (await this.defaultSelfChecker(system)),
      title: input.title,
    })
  }

  /** 배정 표 선택지(FR-005·FR-009, C16): 시스템마다 그 부문 아키텍트·수행팀과 기본 담당 */
  async assigneeOptions(actor: Subject, systemIds: readonly string[]) {
    requireAdmin(actor, 'compliance.campaign.manage')
    const result = []
    for (const id of systemIds.slice(0, 200)) {
      const system = await this.assessments.system(id)
      if (!system) continue
      const users = await this.db.client.roleAssignment.findMany({
        where: {
          revokedAt: null,
          role: { in: ['architect', 'delivery'] },
          division: { code: system.divisionCode },
          user: { status: 'active' },
        },
        select: { role: true, user: { select: { id: true, name: true } } },
        orderBy: { user: { name: 'asc' } },
      })
      const pick = (role: string) => {
        const map = new Map<string, { id: string; name: string; active: boolean }>()
        for (const u of users.filter((x) => x.role === role)) map.set(u.user.id, { ...u.user, active: true })
        return [...map.values()]
      }
      const architects = pick('architect')
      result.push({
        systemId: system.id,
        systemName: system.name,
        division: system.divisionCode,
        active: system.active,
        architects,
        delivery: pick('delivery'),
        defaultAssessorId: architects[0]?.id ?? null,
        defaultSelfCheckerId: await this.defaultSelfChecker(system),
      })
    }
    return result
  }

  /**
   * 대상 배정 표 선택지(FR-005·FR-009): 회차 대상 부문의 시스템 전부와 부문별 아키텍트·수행팀, 시스템별 기본 담당.
   * 시스템 수와 관계없이 쿼리 네 번으로 만든다(부문 시스템이 수백 개여도 한 번에 그린다).
   */
  async targetOptions(actor: Subject, id: string) {
    requireAdmin(actor, 'compliance.campaign.manage')
    const campaign = await this.require(id)
    const targets = await this.campaigns.targets(id)
    const systems = await this.db.client.system.findMany({
      where: {
        OR: [
          { division: { code: { in: campaign.divisionCodes } }, mergedIntoId: null, active: true },
          { id: { in: targets.map((t) => t.systemId) } },
        ],
      },
      select: { id: true, name: true, active: true, division: { select: { code: true } } },
      orderBy: { name: 'asc' },
    })
    const people = await this.db.client.roleAssignment.findMany({
      where: {
        revokedAt: null,
        role: { in: ['architect', 'delivery'] },
        division: { code: { in: campaign.divisionCodes } },
        user: { status: 'active' },
      },
      select: {
        role: true,
        division: { select: { code: true } },
        user: { select: { id: true, name: true } },
      },
      orderBy: { user: { name: 'asc' } },
    })
    const byDivision = new Map<string, { architects: Map<string, string>; delivery: Map<string, string> }>()
    for (const code of campaign.divisionCodes)
      byDivision.set(code, { architects: new Map(), delivery: new Map() })
    for (const p of people) {
      const entry = p.division ? byDivision.get(p.division.code) : undefined
      if (!entry) continue
      ;(p.role === 'architect' ? entry.architects : entry.delivery).set(p.user.id, p.user.name)
    }
    // 기본 자가 점검 담당: 시스템의 최신 리뷰를 만든 사람(아직 그 부문 수행팀이면)
    const reviews = await this.db.client.review.findMany({
      where: { systemId: { in: systems.map((s) => s.id) }, discardedAt: null },
      select: { systemId: true, artifact: { select: { authorId: true, createdAt: true } } },
    })
    const latestAuthor = new Map<string, { authorId: string; at: number }>()
    for (const r of reviews) {
      const at = r.artifact.createdAt.getTime()
      const prev = latestAuthor.get(r.systemId)
      if (!prev || prev.at < at) latestAuthor.set(r.systemId, { authorId: r.artifact.authorId, at })
    }
    const list = (map: Map<string, string>) =>
      [...map].map(([userId, name]) => ({ id: userId, name, active: true }))
    return {
      people: [...byDivision].map(([division, entry]) => ({
        division,
        architects: list(entry.architects),
        delivery: list(entry.delivery),
      })),
      systems: systems.map((sys) => {
        const entry = byDivision.get(sys.division.code)
        const author = latestAuthor.get(sys.id)?.authorId
        return {
          systemId: sys.id,
          systemName: sys.name,
          division: sys.division.code,
          active: sys.active,
          defaultAssessorId: entry ? ([...entry.architects.keys()][0] ?? null) : null,
          defaultSelfCheckerId: author && entry?.delivery.has(author) ? author : null,
        }
      }),
    }
  }

  /* ---------- 내부 ---------- */

  private async createFor(
    campaign: CampaignRow,
    targets: readonly { systemId: string; assessorId: string; selfCheckerId: string | null }[],
  ): Promise<StartResult> {
    const result: StartResult = { created: [], skipped: [] }
    if (!campaign.templateVersionId || !campaign.lineVersionId) return result
    const templateVersion = await this.templateRows.version(campaign.templateVersionId)
    const line = await this.templateRows.line(campaign.lineVersionId)
    if (!templateVersion || !line) throw new DomainError('not-found', '회차 평가표 버전 없음')
    for (let i = 0; i < targets.length; i += START_CHUNK) {
      for (const target of targets.slice(i, i + START_CHUNK)) {
        const system = await this.assessments.system(target.systemId)
        if (!system) continue
        const family = await this.assessments.systemFamily(system.id)
        const existing = await this.assessments.existing(campaign.id, [
          ...new Set([target.systemId, ...family]),
        ])
        if (existing) {
          result.skipped.push({ systemId: target.systemId, code: existing, reason: 'exists' })
          continue
        }
        if (!system.active) {
          result.skipped.push({ systemId: target.systemId, code: '', reason: 'inactive' })
          continue
        }
        const { code } = await this.writer.create({
          system,
          campaign: { id: campaign.id, name: campaign.name, dueOn: campaign.dueOn },
          templateId: campaign.templateId,
          templateVersion,
          line,
          assessorId: target.assessorId,
          selfCheckerId: target.selfCheckerId,
        })
        result.created.push({ systemId: target.systemId, code })
      }
    }
    return result
  }

  private async checkTargets(
    campaign: Pick<CampaignRow, 'divisionCodes'>,
    targets: readonly TargetInput[],
  ): Promise<{ systemId: string; assessorId: string; selfCheckerId: string | null }[]> {
    if (targets.length > 200) throw invalid('targets', '대상은 한 번에 200개까지입니다')
    const seen = new Set<string>()
    const result = []
    for (const target of targets) {
      const system = await this.assessments.system(target.systemId)
      if (!system) throw invalid('systemId', '없는 시스템입니다')
      checkTarget(campaign, system)
      if (seen.has(system.id)) continue
      seen.add(system.id)
      await this.checkPerson(target.assessorId, system, 'assessor')
      if (target.selfCheckerId) await this.checkPerson(target.selfCheckerId, system, 'self')
      result.push({
        systemId: system.id,
        assessorId: target.assessorId,
        selfCheckerId: target.selfCheckerId ?? null,
      })
    }
    return result
  }

  private async checkPerson(userId: string, system: SystemRow, kind: 'assessor' | 'self'): Promise<void> {
    const subject = await this.subjects.load(userId)
    const ok =
      subject?.active &&
      (kind === 'assessor'
        ? isDivisionArchitect(subject, system.divisionCode)
        : isDivisionMember(subject, system.divisionCode, 'delivery') ||
          isDivisionArchitect(subject, system.divisionCode))
    if (!ok)
      throw invalid(
        kind === 'assessor' ? 'assessorId' : 'selfCheckerId',
        `${system.name}: ${kind === 'assessor' ? '평가 담당은 그 부문 아키텍트' : '자가 점검 담당은 그 부문 수행팀'}여야 합니다`,
      )
  }

  /** 기본 자가 점검 담당: 그 시스템의 최신 리뷰를 만든 사람(아직 그 부문 수행팀이면) */
  private async defaultSelfChecker(system: SystemRow): Promise<string | null> {
    const family = await this.assessments.systemFamily(system.id)
    const latest = await this.db.client.review.findFirst({
      where: { systemId: { in: family }, discardedAt: null },
      orderBy: { artifact: { createdAt: 'desc' } },
      select: { artifact: { select: { authorId: true } } },
    })
    if (!latest) return null
    const subject = await this.subjects.load(latest.artifact.authorId)
    return subject && isDivisionMember(subject, system.divisionCode, 'delivery') ? subject.userId : null
  }

  private async manageable(actor: Subject, id: string): Promise<CampaignRow> {
    const row = await this.require(id)
    if (!canManageCampaign(actor, row.divisionCodes))
      throw new DomainError('forbidden', '이 회차를 관리할 권한 없음')
    return row
  }

  private async uniqueName(name: string, exceptId?: string): Promise<string> {
    const checked = checkCampaignName(name)
    if (await this.campaigns.nameTaken(checked, exceptId))
      throw new DomainError('conflict', '같은 이름의 회차가 있음', {
        errors: [{ field: 'name', message: '같은 이름의 회차가 이미 있습니다' }],
      })
    return checked
  }

  private async view(actor: Subject, row: CampaignRow, withTargets: boolean) {
    const template = await this.templateRows.template(row.templateId)
    const version = row.templateVersionId ? await this.templateRows.version(row.templateVersionId) : null
    const assessments = await this.campaigns.assessments(row.id)
    const progress: Record<string, number> = {}
    const salesOnly = row.divisionCodes.every((d) => seesProgressOnly(actor, d))
    const codeBySystem = new Map<string, string>()
    for (const a of assessments) {
      const stage = stageOf(a)
      if (salesOnly && (stage === 'draft' || stage === 'self_submitted' || stage === 'discarded')) continue
      progress[stage] = (progress[stage] ?? 0) + 1
      if (!a.discardedAt) codeBySystem.set(a.systemId, a.artifact.code)
    }
    const base = {
      id: row.id,
      name: row.name,
      dueOn: dayText(row.dueOn),
      status: row.status,
      template: { id: row.templateId, name: template?.name ?? '', versionNo: version?.versionNo ?? null },
      divisionCodes: row.divisionCodes,
      progress,
      startedAt: row.startedAt,
      closedAt: row.closedAt,
      canManage: canManageCampaign(actor, row.divisionCodes),
    }
    if (!withTargets) return { ...base, targets: [], targetCount: 0 }
    const targets = await this.campaigns.targets(row.id)
    const users = await this.db.client.user.findMany({
      where: {
        id: { in: targets.flatMap((t) => [t.assessorId, ...(t.selfCheckerId ? [t.selfCheckerId] : [])]) },
      },
      select: { id: true, name: true },
    })
    const nameOf = new Map(users.map((u) => [u.id, u.name]))
    const systems = await this.db.client.system.findMany({
      where: { id: { in: targets.map((t) => t.systemId) } },
      select: { id: true, name: true },
    })
    const systemName = new Map(systems.map((s) => [s.id, s.name]))
    return {
      ...base,
      targetCount: targets.length,
      targets: targets.map((t) => ({
        systemId: t.systemId,
        systemName: systemName.get(t.systemId) ?? '',
        assessorId: t.assessorId,
        assessorName: nameOf.get(t.assessorId) ?? '',
        selfCheckerId: t.selfCheckerId,
        selfCheckerName: t.selfCheckerId ? (nameOf.get(t.selfCheckerId) ?? '') : null,
        assessmentCode: salesOnly ? null : (codeBySystem.get(t.systemId) ?? null),
      })),
    }
  }

  private record(action: string, targetId: string, after: unknown, before?: unknown) {
    return this.audit.record({ action, targetType: 'compliance_campaign', targetId, before, after })
  }
}
