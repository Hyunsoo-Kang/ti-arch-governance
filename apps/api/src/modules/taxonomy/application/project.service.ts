import { Inject, Injectable } from '@nestjs/common'
import { canManageProject, type DivisionCode, readScope, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import {
  checkProjectCode,
  checkProjectDescription,
  checkProjectName,
  checkProjectPeriod,
  formatProjectDate,
  parseProjectDate,
  type ProjectStatus,
} from '../domain/project.js'

export interface ProjectRefView {
  id: string
  code: string
  name: string
  division: string
  status: ProjectStatus
}

export interface ProjectView extends ProjectRefView {
  divisionName: string
  description: string | null
  startsOn: string | null
  endsOn: string | null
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
  code?: string
  name?: string
  description?: string | null
  startsOn?: string | null
  endsOn?: string | null
  status?: ProjectStatus
  systemIds?: string[]
}

const select = {
  id: true,
  code: true,
  name: true,
  description: true,
  startsOn: true,
  endsOn: true,
  status: true,
  version: true,
  division: { select: { code: true, name: true } },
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
  version: number
  division: { code: string; name: string }
  systems: { system: { id: string; name: string; division: { code: string } } }[]
}

export const projectEtag = (version: number): string => `"p${version}"`

const view = (row: Row): ProjectView => ({
  id: row.id,
  code: row.code,
  name: row.name,
  division: row.division.code,
  divisionName: row.division.name,
  status: row.status,
  description: row.description,
  startsOn: formatProjectDate(row.startsOn),
  endsOn: formatProjectDate(row.endsOn),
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
  ) {}

  /** 읽을 수 있는 부문(null = 전부) */
  readableDivisions(actor: Subject): string[] | null {
    const scope = readScope(actor)
    if (scope.kind === 'all') return null
    if (scope.kind === 'none') return []
    return scope.approvedIn
  }

  async list(
    actor: Subject,
    input: { q?: string; divisionCode?: string; status?: ProjectStatus; page: number; limit: number },
  ): Promise<ProjectPage> {
    const readable = this.readableDivisions(actor)
    const q = input.q?.trim()
    const where = {
      ...(readable ? { division: { code: { in: readable } } } : {}),
      ...(input.divisionCode ? { AND: [{ division: { code: input.divisionCode } }] } : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' as const } },
              { code: { contains: q.toUpperCase() } },
            ],
          }
        : {}),
    }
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
      const division = await this.db.client.division.findUnique({ where: { code: input.divisionCode } })
      if (!division)
        throw new DomainError('validation', '없는 부문', {
          errors: [{ field: 'divisionCode', message: '없는 부문입니다' }],
        })
      await this.requireUniqueCode(division.id, code)
      const systemIds = await this.checkSystems(input.systemIds ?? [])
      const row = await this.db.client.project.create({
        data: {
          divisionId: division.id,
          code,
          name,
          description,
          startsOn,
          endsOn,
          status: input.status ?? 'active',
          createdBy: actor.userId,
          systems: { create: systemIds.map((systemId) => ({ systemId })) },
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
      const current = await this.db.client.project.findUnique({ where: { id }, select })
      if (!current || !this.canRead(actor, current.division.code))
        throw new DomainError('not-found', '프로젝트 없음')
      if (!canManageProject(actor, current.division.code as DivisionCode))
        throw new DomainError('forbidden', '이 부문의 프로젝트를 관리할 권한 없음')
      if (ifMatch !== projectEtag(current.version))
        throw new DomainError('conflict', '다른 사용자가 먼저 변경함')
      if (input.divisionCode && input.divisionCode !== current.division.code)
        throw new DomainError('validation', '프로젝트 부문은 바꿀 수 없습니다', {
          errors: [{ field: 'divisionCode', message: '프로젝트 부문은 바꿀 수 없습니다' }],
        })
      const code = input.code !== undefined ? checkProjectCode(input.code) : current.code
      if (code !== current.code) {
        const division = await this.db.client.division.findUniqueOrThrow({
          where: { code: current.division.code },
        })
        await this.requireUniqueCode(division.id, code)
      }
      const startsOn =
        input.startsOn !== undefined ? parseProjectDate('startsOn', input.startsOn) : current.startsOn
      const endsOn = input.endsOn !== undefined ? parseProjectDate('endsOn', input.endsOn) : current.endsOn
      checkProjectPeriod(startsOn, endsOn)
      const systemIds = input.systemIds ? await this.checkSystems(input.systemIds) : null
      const bumped = await this.db.client.project.updateMany({
        where: { id, version: current.version },
        data: {
          code,
          ...(input.name !== undefined ? { name: checkProjectName(input.name) } : {}),
          ...(input.description !== undefined
            ? { description: checkProjectDescription(input.description) }
            : {}),
          startsOn,
          endsOn,
          ...(input.status ? { status: input.status } : {}),
          version: { increment: 1 },
        },
      })
      if (bumped.count === 0) throw new DomainError('conflict', '다른 사용자가 먼저 변경함')
      if (systemIds) {
        await this.db.client.projectSystem.deleteMany({ where: { projectId: id } })
        await this.db.client.projectSystem.createMany({
          data: systemIds.map((systemId) => ({ projectId: id, systemId })),
        })
      }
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

  private auditShape(p: ProjectView) {
    return {
      division: p.division,
      projectCode: p.code,
      name: p.name,
      description: p.description,
      startsOn: p.startsOn,
      endsOn: p.endsOn,
      status: p.status,
      systems: p.systems.map((s) => s.name),
    }
  }
}
