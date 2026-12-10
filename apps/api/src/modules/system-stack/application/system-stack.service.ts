import { Inject, Injectable } from '@nestjs/common'
import { type DivisionCode, seesDivision, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { BaselineConformance, levelKey, type VersionLevel } from '../../baselines/index.js'
import { intelKey, TechIntelReader, type TechIntelView } from '../../tech-intel/index.js'
import {
  canEditStack,
  checkStack,
  type ServerEnvironment,
  type ServerInput,
  type ServerRole,
} from '../domain/stack.js'
import { componentFlags } from '../domain/flags.js'
import { ClientSolutionsService, type TransitionView } from './client-solutions.service.js'

export interface StackComponentView {
  id: string
  technology: { id: string; name: string; category: string }
  version: string
  note: string | null
  intel: TechIntelView | null
  /** 시스템 부문에서 이 설치 버전을 덮는 기준선 항목 */
  baseline: VersionLevel | null
  violation: boolean
  flagged: boolean
}

export interface StackServerView {
  id: string
  role: ServerRole
  environment: ServerEnvironment
  name: string
  count: number
  cpuCores: number | null
  memoryGb: number | null
  components: StackComponentView[]
}

export interface SystemStackView {
  system: { id: string; name: string; division: { code: string; name: string }; clientId: string | null }
  /** 064 고객사 솔루션 제약으로 계산한 전환 가능 범위(고객사·솔루션이 없으면 null) */
  transition: TransitionView | null
  version: number
  updatedAt: string | null
  canEdit: boolean
  servers: StackServerView[]
}

const serverSelect = {
  id: true,
  role: true,
  environment: true,
  name: true,
  count: true,
  cpuCores: true,
  memoryGb: true,
  components: {
    orderBy: { sortOrder: 'asc' },
    select: {
      id: true,
      version: true,
      note: true,
      technology: { select: { id: true, name: true, defaultCategory: { select: { label: true } } } },
    },
  },
} as const

/** 045 시스템 서버 구성: 서버 묶음과 그 위 구성 요소(정확한 버전). 구성 요소마다 기술 동향(지원 종료·취약점)을 붙인다 */
@Injectable()
export class SystemStackService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(TechIntelReader) private readonly intel: TechIntelReader,
    @Inject(BaselineConformance) private readonly baselines: BaselineConformance,
    @Inject(ClientSolutionsService) private readonly solutions: ClientSolutionsService,
  ) {}

  async get(actor: Subject, systemId: string): Promise<SystemStackView> {
    const system = await this.readable(actor, systemId)
    const servers = await this.db.client.systemServer.findMany({
      where: { systemId },
      orderBy: { sortOrder: 'asc' },
      select: serverSelect,
    })
    const pairs = servers.flatMap((s) =>
      s.components.map((c) => ({ technologyId: c.technology.id, minVersion: c.version })),
    )
    const intel = await this.intel.summaries(pairs)
    const levels = await this.baselines.levelsAt({
      divisionCode: system.division.code as DivisionCode,
      clientIds: system.clientId ? [system.clientId] : [],
      pairs: pairs.map((p) => ({ technologyId: p.technologyId, version: p.minVersion })),
    })
    return {
      system: { id: system.id, name: system.name, division: system.division, clientId: system.clientId },
      transition: await this.solutions.transitionOf(system),
      version: system.stackVersion,
      updatedAt: system.stackUpdatedAt?.toISOString() ?? null,
      canEdit: canEditStack(actor, system.division.code as DivisionCode),
      servers: servers.map((s) => ({
        id: s.id,
        role: s.role,
        environment: s.environment,
        name: s.name,
        count: s.count,
        cpuCores: s.cpuCores,
        memoryGb: s.memoryGb,
        components: s.components.map((c) => {
          const signals = {
            intel: intel.get(intelKey(c.technology.id, c.version)) ?? null,
            baseline: levels.get(levelKey(c.technology.id, c.version)) ?? null,
          }
          return {
            id: c.id,
            technology: {
              id: c.technology.id,
              name: c.technology.name,
              category: c.technology.defaultCategory.label,
            },
            version: c.version,
            note: c.note,
            ...signals,
            ...componentFlags(signals),
          }
        }),
      })),
    }
  }

  /** 서버 구성 전체를 바꾼다. version은 읽을 때 받은 값 — 그사이 다른 사람이 고쳤으면 409 */
  async save(
    actor: Subject,
    systemId: string,
    input: { version: number; servers: ServerInput[] },
  ): Promise<SystemStackView> {
    const servers = checkStack(input.servers)
    await this.db.transaction(async () => {
      const system = await this.readable(actor, systemId)
      if (!canEditStack(actor, system.division.code as DivisionCode))
        throw new DomainError('forbidden', '이 시스템의 서버 구성을 고칠 권한 없음')
      await this.requireTechnologies(servers)
      const before = await this.summary(systemId)
      const bumped = await this.db.client.system.updateMany({
        where: { id: systemId, stackVersion: input.version },
        data: { stackVersion: { increment: 1 }, stackUpdatedAt: new Date(), stackUpdatedBy: actor.userId },
      })
      if (bumped.count === 0) throw new DomainError('conflict', '다른 사용자가 먼저 서버 구성을 고쳤습니다')
      await this.db.client.systemServer.deleteMany({ where: { systemId } })
      for (const [i, server] of servers.entries()) {
        await this.db.client.systemServer.create({
          data: {
            systemId,
            role: server.role,
            environment: server.environment,
            name: server.name,
            count: server.count,
            cpuCores: server.cpuCores ?? null,
            memoryGb: server.memoryGb ?? null,
            sortOrder: i,
            components: {
              create: server.components.map((c, j) => ({
                technologyId: c.technologyId,
                version: c.version,
                note: c.note ?? null,
                sortOrder: j,
              })),
            },
          },
        })
      }
      await this.audit.record({
        action: 'system.stack_set',
        targetType: 'system',
        targetId: systemId,
        before,
        after: await this.summary(systemId),
      })
    })
    return this.get(actor, systemId)
  }

  private async readable(actor: Subject, systemId: string) {
    const system = await this.db.client.system.findUnique({
      where: { id: systemId },
      select: {
        id: true,
        name: true,
        mergedIntoId: true,
        stackVersion: true,
        stackUpdatedAt: true,
        clientId: true,
        division: { select: { code: true, name: true } },
      },
    })
    if (!system || system.mergedIntoId || !seesDivision(actor, system.division.code as DivisionCode))
      throw new DomainError('not-found', '시스템 없음')
    return system
  }

  private async requireTechnologies(servers: readonly ServerInput[]): Promise<void> {
    const ids = [...new Set(servers.flatMap((s) => s.components.map((c) => c.technologyId)))]
    if (ids.length === 0) return
    const found = await this.db.client.technology.findMany({
      where: { id: { in: ids }, active: true, mergedIntoId: null },
      select: { id: true },
    })
    const known = new Set(found.map((t) => t.id))
    for (const [i, server] of servers.entries())
      for (const [j, c] of server.components.entries())
        if (!known.has(c.technologyId))
          throw new DomainError('validation', '없거나 쓰지 않는 기술입니다', {
            errors: [
              { field: `servers[${i}].components[${j}].technologyId`, message: '없거나 쓰지 않는 기술' },
            ],
          })
  }

  /** 감사 기록용: 서버마다 '이름(역할·환경·대수) 기술 버전, …' */
  private async summary(systemId: string): Promise<string[]> {
    const servers = await this.db.client.systemServer.findMany({
      where: { systemId },
      orderBy: { sortOrder: 'asc' },
      select: serverSelect,
    })
    return servers.map(
      (s) =>
        `${s.name}(${s.role}·${s.environment}·${s.count}대) ` +
        s.components.map((c) => `${c.technology.name} ${c.version}`).join(', '),
    )
  }
}
