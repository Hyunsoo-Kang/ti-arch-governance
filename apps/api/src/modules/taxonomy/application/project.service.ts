import { Inject, Injectable } from '@nestjs/common'
import { canManageProject, type DivisionCode, readScope, type Subject } from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { isoDay, kstToday } from '../../../shared/time/date.js'
import { AuditRecorder } from '../../audit/index.js'
import { ClientService } from './client.service.js'
import { DivisionDirectory, SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import {
  autoCodePrefix,
  checkProjectCode,
  checkProjectDescription,
  checkProjectName,
  checkProjectPeriod,
  nextProjectCode,
  parseProjectDate,
  PROJECT_GATE_PLAN_MAX,
  type ProjectPhase,
  type ProjectStatus,
} from '../domain/project.js'

export interface ProjectRefView {
  id: string
  code: string
  name: string
  division: string
  status: ProjectStatus
}

export interface ProjectMemberView {
  id: string
  name: string
  active: boolean
}

export interface ProjectView extends ProjectRefView {
  divisionName: string
  /** 053 고객사. 사내 프로젝트는 null */
  client: { id: string; name: string } | null
  description: string | null
  startsOn: string | null
  endsOn: string | null
  phase: ProjectPhase
  leadArchitect: ProjectMemberView | null
  pm: ProjectMemberView | null
  /** 게이트별 계획 기한(게이트 순서) */
  gatePlan: { gateId: string; gateName: string; dueOn: string }[]
  systems: { id: string; name: string; division: string }[]
  etag: string
}

export interface ProjectPage {
  items: ProjectView[]
  total: number
  page: number
  limit: number
}

export interface ProjectInput {
  divisionCode?: DivisionCode
  clientId?: string | null
  code?: string
  name?: string
  description?: string | null
  startsOn?: string | null
  endsOn?: string | null
  status?: ProjectStatus
  systemIds?: string[]
  phase?: ProjectPhase
  leadArchitectId?: string | null
  pmId?: string | null
  gatePlan?: { gateId: string; dueOn: string }[]
}

const select = {
  id: true,
  code: true,
  name: true,
  description: true,
  startsOn: true,
  endsOn: true,
  status: true,
  phase: true,
  version: true,
  division: { select: { code: true, name: true } },
  client: { select: { id: true, name: true } },
  leadArchitect: { select: { id: true, name: true, status: true } },
  pm: { select: { id: true, name: true, status: true } },
  gatePlans: {
    select: { gateId: true, dueOn: true, gate: { select: { name: true, sortOrder: true } } },
  },
  systems: {
    select: { system: { select: { id: true, name: true, division: { select: { code: true } } } } },
    orderBy: { system: { name: 'asc' } },
  },
} as const

type Row = {
  id: string
  code: string
  name: string
  description: string | null
  startsOn: Date | null
  endsOn: Date | null
  status: ProjectStatus
  phase: ProjectPhase
  version: number
  division: { code: string; name: string }
  client: { id: string; name: string } | null
  leadArchitect: { id: string; name: string; status: 'active' | 'inactive' } | null
  pm: { id: string; name: string; status: 'active' | 'inactive' } | null
  gatePlans: { gateId: string; dueOn: Date; gate: { name: string; sortOrder: number } }[]
  systems: { system: { id: string; name: string; division: { code: string } } }[]
}

const member = (u: { id: string; name: string; status: 'active' | 'inactive' } | null) =>
  u ? { id: u.id, name: u.name, active: u.status === 'active' } : null

export const projectEtag = (version: number): string => `"p${version}"`

const view = (row: Row): ProjectView => ({
  id: row.id,
  code: row.code,
  name: row.name,
  division: row.division.code,
  divisionName: row.division.name,
  client: row.client,
  status: row.status,
  description: row.description,
  startsOn: isoDay(row.startsOn),
  endsOn: isoDay(row.endsOn),
  phase: row.phase,
  leadArchitect: member(row.leadArchitect),
  pm: member(row.pm),
  gatePlan: [...row.gatePlans]
    .sort((a, b) => a.gate.sortOrder - b.gate.sortOrder)
    .map((p) => ({ gateId: p.gateId, gateName: p.gate.name, dueOn: isoDay(p.dueOn) })),
  systems: row.systems.map(({ system }) => ({
    id: system.id,
    name: system.name,
    division: system.division.code,
  })),
  etag: projectEtag(row.version),
})

/** 프로젝트(007 FR-030, research R9). 열람은 부문 읽기 권한, 관리는 관리자·그 부문 아키텍트 */
@Injectable()
export class ProjectService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(DivisionDirectory) private readonly divisions: DivisionDirectory,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
    @Inject(ClientService) private readonly clients: ClientService,
  ) {}

  /** 프로젝트에 묶인 시스템 id(권한과 무관, 근거 우선순위 계산용) */
  async clientIdOf(projectId: string): Promise<string | null> {
    const row = await this.db.client.project.findUnique({
      where: { id: projectId },
      select: { clientId: true },
    })
    return row?.clientId ?? null
  }

  async systemIdsOf(projectId: string): Promise<string[]> {
    const rows = await this.db.client.projectSystem.findMany({
      where: { projectId },
      select: { systemId: true },
    })
    return rows.map((r) => r.systemId)
  }

  /** 읽을 수 있는 부문(null = 전부) */
  readableDivisions(actor: Subject): string[] | null {
    const scope = readScope(actor)
    if (scope.kind === 'all') return null
    if (scope.kind === 'none') return []
    return scope.approvedIn
  }

  async list(
    actor: Subject,
    input: {
      q?: string
      divisionCode?: string
      clientId?: string
      status?: ProjectStatus
      page: number
      limit: number
    },
  ): Promise<ProjectPage> {
    const where = this.where(actor, input)
    const [total, rows] = await Promise.all([
      this.db.client.project.count({ where }),
      this.db.client.project.findMany({
        where,
        select,
        orderBy: [{ status: 'asc' }, { division: { sortOrder: 'asc' } }, { code: 'asc' }],
        skip: (input.page - 1) * input.limit,
        take: input.limit,
      }),
    ])
    return { items: rows.map(view), total, page: input.page, limit: input.limit }
  }

  /** 조건에 맞는 읽을 수 있는 프로젝트 전부(012 포트폴리오가 건강으로 정렬한 뒤 나눈다) */
  async matching(
    actor: Subject,
    input: {
      q?: string
      divisionCode?: string
      clientId?: string
      status?: ProjectStatus
      phase?: ProjectPhase
    },
  ): Promise<ProjectView[]> {
    const rows = await this.db.client.project.findMany({
      where: { ...this.where(actor, input), ...(input.phase ? { phase: input.phase } : {}) },
      select,
      orderBy: [{ status: 'asc' }, { division: { sortOrder: 'asc' } }, { code: 'asc' }],
    })
    return rows.map(view)
  }

  private where(
    actor: Subject,
    input: { q?: string; divisionCode?: string; clientId?: string; status?: ProjectStatus },
  ) {
    const readable = this.readableDivisions(actor)
    const q = input.q?.trim()
    return {
      ...(readable ? { division: { code: { in: readable } } } : {}),
      ...(input.divisionCode ? { AND: [{ division: { code: input.divisionCode } }] } : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(input.clientId ? { clientId: input.clientId } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' as const } },
              { code: { contains: q.toUpperCase() } },
            ],
          }
        : {}),
    }
  }

  async get(actor: Subject, id: string): Promise<ProjectView> {
    const row = await this.db.client.project.findUnique({ where: { id }, select })
    if (!row || !this.canRead(actor, row.division.code)) throw new DomainError('not-found', '프로젝트 없음')
    return view(row)
  }

  /** `{부문}/{코드}`로 찾는다. 읽을 수 없으면 없는 것과 같다 */
  async findByKey(actor: Subject, divisionCode: string, code: string): Promise<ProjectView | null> {
    const row = await this.db.client.project.findFirst({
      where: { division: { code: divisionCode }, code: code.toUpperCase() },
      select,
    })
    return row && this.canRead(actor, row.division.code) ? view(row) : null
  }

  async create(actor: Subject, input: ProjectInput): Promise<ProjectView> {
    if (!input.divisionCode || input.code === undefined || input.name === undefined)
      throw new DomainError('validation', '부문·코드·이름이 필요합니다', {
        errors: [{ field: 'divisionCode', message: '부문·코드·이름이 필요합니다' }],
      })
    if (!canManageProject(actor, input.divisionCode))
      throw new DomainError('forbidden', '이 부문의 프로젝트를 관리할 권한 없음')
    const code = checkProjectCode(input.code)
    const name = checkProjectName(input.name)
    const description = checkProjectDescription(input.description ?? null)
    const startsOn = parseProjectDate('startsOn', input.startsOn ?? null)
    const endsOn = parseProjectDate('endsOn', input.endsOn ?? null)
    checkProjectPeriod(startsOn, endsOn)
    return this.db.transaction(async () => {
      const divisionId = input.divisionCode ? await this.divisions.idOf(input.divisionCode) : null
      if (!divisionId)
        throw new DomainError('validation', '없는 부문', {
          errors: [{ field: 'divisionCode', message: '없는 부문입니다' }],
        })
      await this.requireUniqueCode(divisionId, code)
      const client = input.clientId
        ? await this.clients.requireUsable(input.clientId, input.divisionCode as DivisionCode, 'clientId')
        : null
      const systemIds = await this.checkSystems(input.systemIds ?? [])
      await this.checkMembers(input)
      const gatePlan = await this.checkGatePlan(input.gatePlan ?? [])
      const row = await this.db.client.project.create({
        data: {
          divisionId,
          clientId: client?.id ?? null,
          code,
          name,
          description,
          startsOn,
          endsOn,
          status: input.status ?? 'active',
          phase: input.phase ?? 'planning',
          leadArchitectId: input.leadArchitectId ?? null,
          pmId: input.pmId ?? null,
          createdBy: actor.userId,
          systems: { create: systemIds.map((systemId) => ({ systemId })) },
          gatePlans: { create: gatePlan },
        },
        select,
      })
      const created = view(row)
      await this.audit.record({
        action: 'project.created',
        targetType: 'project',
        targetId: row.id,
        after: this.auditShape(created),
      })
      return created
    })
  }

  async update(
    actor: Subject,
    id: string,
    ifMatch: string | undefined,
    input: ProjectInput,
  ): Promise<ProjectView> {
    if (!ifMatch)
      throw new DomainError('validation', 'If-Match 헤더가 필요합니다', {
        errors: [{ field: 'If-Match', message: '필요합니다' }],
      })
    return this.db.transaction(async () => {
      const current = await this.manageable(actor, id)
      if (ifMatch !== projectEtag(current.version))
        throw new DomainError('conflict', '다른 사용자가 먼저 변경함')
      if (input.divisionCode && input.divisionCode !== current.division.code)
        throw new DomainError('validation', '프로젝트 부문은 바꿀 수 없습니다', {
          errors: [{ field: 'divisionCode', message: '프로젝트 부문은 바꿀 수 없습니다' }],
        })
      const code = input.code !== undefined ? checkProjectCode(input.code) : current.code
      if (code !== current.code) {
        const divisionId = await this.divisions.idOf(current.division.code)
        if (!divisionId) throw new Error(`프로젝트 부문 ${current.division.code}이 없음`)
        await this.requireUniqueCode(divisionId, code)
      }
      const startsOn =
        input.startsOn !== undefined ? parseProjectDate('startsOn', input.startsOn) : current.startsOn
      const endsOn = input.endsOn !== undefined ? parseProjectDate('endsOn', input.endsOn) : current.endsOn
      checkProjectPeriod(startsOn, endsOn)
      // 고객사를 새로 고르면 사용 중이어야 한다. 그대로 둔 고객사는 사용 중지돼 있어도 받는다
      if (input.clientId)
        await this.clients.requireUsable(
          input.clientId,
          current.division.code as DivisionCode,
          'clientId',
          input.clientId === current.client?.id,
        )
      const systemIds = input.systemIds ? await this.checkSystems(input.systemIds) : null
      await this.checkMembers(input)
      const gatePlan = input.gatePlan ? await this.checkGatePlan(input.gatePlan) : null
      await this.bumpFields(current, input, { code, startsOn, endsOn })
      if (systemIds) await this.replaceSystems(id, systemIds)
      if (gatePlan) await this.replaceGatePlan(id, gatePlan)
      const updated = view(await this.db.client.project.findUniqueOrThrow({ where: { id }, select }))
      await this.audit.record({
        action: 'project.updated',
        targetType: 'project',
        targetId: id,
        before: this.auditShape(view(current)),
        after: this.auditShape(updated),
      })
      return updated
    })
  }

  private async manageable(actor: Subject, id: string) {
    const current = await this.db.client.project.findUnique({ where: { id }, select })
    if (!current || !this.canRead(actor, current.division.code))
      throw new DomainError('not-found', '프로젝트 없음')
    if (!canManageProject(actor, current.division.code as DivisionCode))
      throw new DomainError('forbidden', '이 부문의 프로젝트를 관리할 권한 없음')
    return current
  }

  private async bumpFields(
    current: { id: string; version: number },
    input: ProjectInput,
    checked: { code: string; startsOn: Date | null; endsOn: Date | null },
  ): Promise<void> {
    const bumped = await this.db.client.project.updateMany({
      where: { id: current.id, version: current.version },
      data: {
        code: checked.code,
        ...(input.name !== undefined ? { name: checkProjectName(input.name) } : {}),
        ...(input.description !== undefined
          ? { description: checkProjectDescription(input.description) }
          : {}),
        startsOn: checked.startsOn,
        endsOn: checked.endsOn,
        ...(input.status ? { status: input.status } : {}),
        ...(input.phase ? { phase: input.phase } : {}),
        ...(input.leadArchitectId !== undefined ? { leadArchitectId: input.leadArchitectId } : {}),
        ...(input.pmId !== undefined ? { pmId: input.pmId } : {}),
        ...(input.clientId !== undefined ? { clientId: input.clientId } : {}),
        version: { increment: 1 },
      },
    })
    if (bumped.count === 0) throw new DomainError('conflict', '다른 사용자가 먼저 변경함')
  }

  private async replaceSystems(projectId: string, systemIds: readonly string[]): Promise<void> {
    await this.db.client.projectSystem.deleteMany({ where: { projectId } })
    await this.db.client.projectSystem.createMany({
      data: systemIds.map((systemId) => ({ projectId, systemId })),
    })
  }

  private async replaceGatePlan(
    projectId: string,
    gatePlan: Awaited<ReturnType<ProjectService['checkGatePlan']>>,
  ): Promise<void> {
    await this.db.client.projectGatePlan.deleteMany({ where: { projectId } })
    await this.db.client.projectGatePlan.createMany({
      data: gatePlan.map((p) => ({ ...p, projectId })),
    })
  }

  /** 시스템 병합(004)에서 부른다: 병합되는 시스템의 프로젝트 연결을 남는 시스템으로 옮긴다 */
  async moveSystem(fromId: string, intoId: string): Promise<void> {
    await this.db.client.$executeRaw`
      INSERT INTO project_system (project_id, system_id)
      SELECT project_id, ${intoId}::uuid FROM project_system WHERE system_id = ${fromId}::uuid
      ON CONFLICT DO NOTHING`
    await this.db.client.projectSystem.deleteMany({ where: { systemId: fromId } })
  }

  private canRead(actor: Subject, divisionCode: string): boolean {
    const readable = this.readableDivisions(actor)
    return readable === null || readable.includes(divisionCode)
  }

  /** 새 프로젝트에 붙일 다음 코드(부문-연도-일련번호). 등록 권한이 있는 부문만 */
  async nextCode(actor: Subject, divisionCode: DivisionCode): Promise<string> {
    if (!canManageProject(actor, divisionCode))
      throw new DomainError('forbidden', '이 부문의 프로젝트를 관리할 권한 없음')
    const divisionId = await this.divisions.idOf(divisionCode)
    if (!divisionId) throw new DomainError('validation', '없는 부문')
    const year = kstToday().slice(0, 4)
    const rows = await this.db.client.project.findMany({
      where: { divisionId, code: { startsWith: autoCodePrefix(divisionCode, year) } },
      select: { code: true },
    })
    return nextProjectCode(
      divisionCode,
      year,
      rows.map((r) => r.code),
    )
  }

  private async requireUniqueCode(divisionId: string, code: string): Promise<void> {
    const existing = await this.db.client.project.findFirst({
      where: { divisionId, code },
      select: { id: true },
    })
    if (existing) throw new DomainError('conflict', `이 부문에 이미 있는 프로젝트 코드: ${code}`)
  }

  private async checkSystems(ids: readonly string[]): Promise<string[]> {
    const unique = [...new Set(ids)]
    if (unique.length > 50)
      throw new DomainError('validation', '관련 시스템은 50개까지입니다', {
        errors: [{ field: 'systemIds', message: '관련 시스템은 50개까지입니다' }],
      })
    const found = await this.db.client.system.count({ where: { id: { in: unique }, mergedIntoId: null } })
    if (found !== unique.length)
      throw new DomainError('validation', '없거나 병합된 시스템이 있습니다', {
        errors: [{ field: 'systemIds', message: '없거나 병합된 시스템이 있습니다' }],
      })
    return unique
  }

  /** 리드 아키텍트·PM은 있는 활성 사용자여야 한다(spec FR-001) */
  private async checkMembers(input: ProjectInput): Promise<void> {
    for (const field of ['leadArchitectId', 'pmId'] as const) {
      const id = input[field]
      if (!id) continue
      const user = await this.subjects.load(id)
      if (!user?.active)
        throw new DomainError('validation', '없거나 비활성인 사용자입니다', {
          errors: [{ field, message: '없거나 비활성인 사용자입니다' }],
        })
    }
  }

  /** 게이트 계획 기한: 사용 중 게이트, 게이트당 하나(spec FR-001) */
  private async checkGatePlan(
    plan: readonly { gateId: string; dueOn: string }[],
  ): Promise<{ gateId: string; dueOn: Date }[]> {
    const invalid = (message: string) => invalidField('gatePlan', message)
    if (plan.length > PROJECT_GATE_PLAN_MAX)
      throw invalid(`게이트 계획은 ${PROJECT_GATE_PLAN_MAX}개까지입니다`)
    const ids = plan.map((p) => p.gateId)
    if (new Set(ids).size !== ids.length) throw invalid('같은 게이트를 두 번 넣었습니다')
    const found = await this.db.client.reviewGate.count({ where: { id: { in: ids }, active: true } })
    if (found !== ids.length) throw invalid('없거나 사용 중지된 게이트가 있습니다')
    return plan.map((p) => {
      const dueOn = parseProjectDate('gatePlan', p.dueOn)
      if (!dueOn) throw invalid('계획 기한 날짜가 필요합니다')
      return { gateId: p.gateId, dueOn }
    })
  }

  private auditShape(p: ProjectView) {
    return {
      division: p.division,
      client: p.client?.name ?? null,
      projectCode: p.code,
      name: p.name,
      description: p.description,
      startsOn: p.startsOn,
      endsOn: p.endsOn,
      status: p.status,
      phase: p.phase,
      leadArchitect: p.leadArchitect?.id ?? null,
      pm: p.pm?.id ?? null,
      gatePlan: p.gatePlan.map((g) => `${g.gateName}:${g.dueOn}`),
      systems: p.systems.map((s) => s.name),
    }
  }
}
