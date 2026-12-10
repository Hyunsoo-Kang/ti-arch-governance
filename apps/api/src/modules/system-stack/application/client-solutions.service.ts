import { Inject, Injectable } from '@nestjs/common'
import { type DivisionCode, seesDivision, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import {
  type Answer,
  highestJdk,
  type Jdk,
  JDKS,
  type SolutionFacts,
  type SystemTransition,
  systemTransition,
  unknownCountOf,
  type VerdictWithCause,
} from '../domain/solution.js'
import { canEditStack } from '../domain/stack.js'

export type SolutionPriority = 'high' | 'medium' | 'low'

/** 판정 칸(DB 열 이름과 같다) */
export const ANSWER_FIELDS = [
  'jdk8',
  'jdk11',
  'jdk17',
  'jdk21',
  'jdk25',
  'javax',
  'jakarta',
  'integrationChange',
  'ipBound',
  'macBound',
  'hostBound',
  'reissueOnServerChange',
  'containerSupport',
] as const
export type AnswerField = (typeof ANSWER_FIELDS)[number]

/** 글 칸과 최대 길이 */
export const TEXT_FIELDS = {
  productVersion: 60,
  vendor: 80,
  recommendedVersion: 100,
  integrationNote: 300,
  licenseBasis: 200,
  scaleOutBasis: 200,
  note: 500,
  source: 200,
} as const
export type TextField = keyof typeof TEXT_FIELDS

export type SolutionInput = Record<AnswerField, Answer> &
  Partial<Record<TextField, string | null>> & {
    technologyId: string
    priority?: SolutionPriority | null
    activex: boolean
    systemIds: string[]
  }

export interface SolutionView extends Record<AnswerField, Answer>, Record<TextField, string | null> {
  id: string
  technology: { id: string; name: string }
  priority: SolutionPriority | null
  activex: boolean
  systems: { id: string; name: string; otherClient: boolean }[]
  active: boolean
  version: number
  unknownCount: number
  updatedAt: string
}

export interface TransitionView {
  solutionCount: number
  jdk: (VerdictWithCause & { version: Jdk })[]
  highestJdk: Jdk | null
  boot3: VerdictWithCause
  boot2: VerdictWithCause
  container: VerdictWithCause
  reissue: string[]
  reissuePresumed: string[]
  integrationChange: string[]
  unknownCount: number
}

export interface ClientSolutionsView {
  client: { id: string; name: string; active: boolean; division: { code: string; name: string } }
  canEdit: boolean
  solutions: SolutionView[]
  systems: { id: string; name: string; transition: TransitionView | null }[]
}

const solutionSelect = {
  id: true,
  clientId: true,
  technologyId: true,
  productVersion: true,
  vendor: true,
  priority: true,
  activex: true,
  jdk8: true,
  jdk11: true,
  jdk17: true,
  jdk21: true,
  jdk25: true,
  javax: true,
  jakarta: true,
  recommendedVersion: true,
  integrationChange: true,
  integrationNote: true,
  licenseBasis: true,
  ipBound: true,
  macBound: true,
  hostBound: true,
  reissueOnServerChange: true,
  containerSupport: true,
  scaleOutBasis: true,
  note: true,
  source: true,
  active: true,
  version: true,
  updatedAt: true,
  technology: { select: { id: true, name: true, mergedInto: { select: { id: true, name: true } } } },
  systems: { select: { system: { select: { id: true, name: true, clientId: true } } } },
} as const

interface SolutionRow {
  id: string
  clientId: string
  technologyId: string
  priority: SolutionPriority | null
  activex: boolean
  active: boolean
  version: number
  updatedAt: Date
  technology: { id: string; name: string; mergedInto: { id: string; name: string } | null }
  systems: { system: { id: string; name: string; clientId: string | null } }[]
  [key: string]: unknown
}

const answersOf = (row: Record<string, unknown>) =>
  Object.fromEntries(ANSWER_FIELDS.map((f) => [f, row[f] as Answer])) as Record<AnswerField, Answer>

/** 기술 병합 뒤에는 남는 기술로 보인다(B4) */
const technologyOf = (row: SolutionRow) =>
  row.technology.mergedInto ?? { id: row.technology.id, name: row.technology.name }

/** 원인으로 보일 솔루션 이름: 기술 + 버전 */
export const solutionName = (row: SolutionRow) =>
  [technologyOf(row).name, row['productVersion'] as string | null].filter(Boolean).join(' ')

export function factsOf(row: SolutionRow): SolutionFacts {
  const a = answersOf(row)
  return {
    id: row.id,
    name: solutionName(row),
    jdk: { '8': a.jdk8, '11': a.jdk11, '17': a.jdk17, '21': a.jdk21, '25': a.jdk25 },
    javax: a.javax,
    jakarta: a.jakarta,
    integrationChange: a.integrationChange,
    ipBound: a.ipBound,
    macBound: a.macBound,
    hostBound: a.hostBound,
    reissueOnServerChange: a.reissueOnServerChange,
    containerSupport: a.containerSupport,
  }
}

export function transitionView(t: SystemTransition | null): TransitionView | null {
  if (!t) return null
  return {
    solutionCount: t.solutionCount,
    jdk: JDKS.map((version) => ({ version, ...t.jdk[version] })),
    highestJdk: highestJdk(t),
    boot3: t.boot3,
    boot2: t.boot2,
    container: t.container,
    reissue: t.reissue,
    reissuePresumed: t.reissuePresumed,
    integrationChange: t.integrationChange,
    unknownCount: t.unknownCount,
  }
}

const clean = (value: string | null | undefined, max: number): string | null => {
  const trimmed = value?.trim() ?? ''
  return trimmed ? trimmed.slice(0, max) : null
}

/**
 * 064 고객사 솔루션 전환 제약. 읽기는 고객사 부문을 보는 사람, 쓰기는 서버 구성(045)을 고치는 사람
 * (관리자, 그 부문 아키텍트·수행팀). 지우지 않고 사용 중지한다
 */
@Injectable()
export class ClientSolutionsService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  async list(
    actor: Subject,
    clientId: string,
    options: { includeRetired: boolean },
  ): Promise<ClientSolutionsView> {
    const client = await this.readable(actor, clientId)
    const rows = (await this.db.client.clientSolution.findMany({
      where: { clientId, ...(options.includeRetired ? {} : { active: true }) },
      orderBy: [{ active: 'desc' }, { priority: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
      select: solutionSelect,
    })) as SolutionRow[]
    const systems = await this.db.client.system.findMany({
      where: { clientId, mergedIntoId: null, active: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    })
    const live = rows.filter((r) => r.active)
    return {
      client: { id: client.id, name: client.name, active: client.active, division: client.division },
      canEdit: this.canEdit(actor, client),
      solutions: rows.map((r) => this.view(r)),
      systems: systems.map((s) => ({
        ...s,
        transition: transitionView(
          systemTransition(live.filter((r) => r.systems.some((l) => l.system.id === s.id)).map(factsOf)),
        ),
      })),
    }
  }

  async create(actor: Subject, clientId: string, input: SolutionInput): Promise<SolutionView> {
    return this.db.transaction(async () => {
      const client = await this.writable(actor, clientId)
      await this.requireTechnology(input.technologyId)
      const systemIds = await this.requireSystems(client.id, input.systemIds)
      const row = await this.db.client.clientSolution.create({
        data: {
          clientId,
          ...this.fields(input),
          createdBy: actor.userId,
          updatedBy: actor.userId,
          systems: { create: systemIds.map((systemId) => ({ systemId })) },
        },
        select: solutionSelect,
      })
      const view = this.view(row)
      await this.audit.record({
        action: 'client_solution.created',
        targetType: 'client_solution',
        targetId: row.id,
        after: auditSummary(view),
      })
      return view
    })
  }

  async update(
    actor: Subject,
    clientId: string,
    solutionId: string,
    input: SolutionInput & { version: number },
  ): Promise<SolutionView> {
    return this.db.transaction(async () => {
      const client = await this.writable(actor, clientId)
      const current = await this.solution(clientId, solutionId)
      if (!current.active) throw new DomainError('conflict', '사용 중지된 솔루션은 되살린 뒤 고칩니다')
      if (input.technologyId !== current.technologyId) await this.requireTechnology(input.technologyId)
      const systemIds = await this.requireSystems(client.id, input.systemIds, current.systems)
      const bumped = await this.db.client.clientSolution.updateMany({
        where: { id: solutionId, version: input.version },
        data: { ...this.fields(input), version: { increment: 1 }, updatedBy: actor.userId },
      })
      if (bumped.count === 0) throw new DomainError('conflict', '다른 사용자가 먼저 이 솔루션을 고쳤습니다')
      await this.db.client.clientSolutionSystem.deleteMany({ where: { solutionId } })
      await this.db.client.clientSolutionSystem.createMany({
        data: systemIds.map((systemId) => ({ solutionId, systemId })),
      })
      const view = this.view(await this.solution(clientId, solutionId))
      await this.audit.record({
        action: 'client_solution.updated',
        targetType: 'client_solution',
        targetId: solutionId,
        before: auditSummary(this.view(current)),
        after: auditSummary(view),
      })
      return view
    })
  }

  /** 사용 중지(retire)·되살리기(restore) */
  async setActive(
    actor: Subject,
    clientId: string,
    solutionId: string,
    input: { version: number; active: boolean },
  ): Promise<SolutionView> {
    return this.db.transaction(async () => {
      await this.writable(actor, clientId)
      const current = await this.solution(clientId, solutionId)
      if (current.active === input.active) return this.view(current)
      const bumped = await this.db.client.clientSolution.updateMany({
        where: { id: solutionId, version: input.version },
        data: { active: input.active, version: { increment: 1 }, updatedBy: actor.userId },
      })
      if (bumped.count === 0) throw new DomainError('conflict', '다른 사용자가 먼저 이 솔루션을 고쳤습니다')
      const view = this.view(await this.solution(clientId, solutionId))
      await this.audit.record({
        action: input.active ? 'client_solution.restored' : 'client_solution.retired',
        targetType: 'client_solution',
        targetId: solutionId,
        after: { name: solutionName(current), clientId },
      })
      return view
    })
  }

  /** 서버 구성(045)에 이 기술(병합된 기술 포함)이 깔린 그 고객사 시스템 */
  async suggestSystems(
    actor: Subject,
    clientId: string,
    technologyId: string,
  ): Promise<{ id: string; name: string }[]> {
    await this.readable(actor, clientId)
    const merged = await this.db.client.technology.findMany({
      where: { mergedIntoId: technologyId },
      select: { id: true },
    })
    return this.db.client.system.findMany({
      where: {
        clientId,
        mergedIntoId: null,
        active: true,
        servers: {
          some: {
            components: { some: { technologyId: { in: [technologyId, ...merged.map((m) => m.id)] } } },
          },
        },
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    })
  }

  /** 시스템 하나의 전환 가능 범위(045 서버 구성 응답). 고객사가 없으면 null */
  async transitionOf(system: { id: string; clientId: string | null }): Promise<TransitionView | null> {
    if (!system.clientId) return null
    const rows = (await this.db.client.clientSolution.findMany({
      where: { clientId: system.clientId, active: true, systems: { some: { systemId: system.id } } },
      select: solutionSelect,
    })) as SolutionRow[]
    return transitionView(systemTransition(rows.map(factsOf)))
  }

  /**
   * 제안 초안(064 명세 4)에 넣을 것: 프로젝트 시스템을 쓰는 사용 중 솔루션과 그 시스템들의 전환 가능 범위.
   * 요청자가 고객사 부문을 볼 수 없으면 아무것도 주지 않는다
   */
  async forProposal(
    actor: Subject,
    clientId: string,
    systemIds: readonly string[],
  ): Promise<{
    solutions: SolutionView[]
    systems: { id: string; name: string; transition: TransitionView | null }[]
  }> {
    const empty = { solutions: [], systems: [] }
    if (systemIds.length === 0) return empty
    const client = await this.db.client.client.findUnique({
      where: { id: clientId },
      select: { division: { select: { code: true } } },
    })
    if (!client || !seesDivision(actor, client.division.code as DivisionCode)) return empty
    const systems = await this.db.client.system.findMany({
      where: { id: { in: [...systemIds] }, clientId, mergedIntoId: null },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    })
    if (systems.length === 0) return empty
    const ids = systems.map((s) => s.id)
    const rows = (await this.db.client.clientSolution.findMany({
      where: { clientId, active: true, systems: { some: { systemId: { in: ids } } } },
      orderBy: [{ priority: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
      select: solutionSelect,
    })) as SolutionRow[]
    return {
      solutions: rows.map((r) => this.view(r)),
      systems: systems.map((s) => ({
        ...s,
        transition: transitionView(
          systemTransition(rows.filter((r) => r.systems.some((l) => l.system.id === s.id)).map(factsOf)),
        ),
      })),
    }
  }

  private view(row: SolutionRow): SolutionView {
    const text = Object.fromEntries(
      (Object.keys(TEXT_FIELDS) as TextField[]).map((f) => [f, (row[f] as string | null) ?? null]),
    ) as Record<TextField, string | null>
    return {
      id: row.id,
      technology: technologyOf(row),
      ...text,
      priority: row.priority,
      activex: row.activex,
      ...answersOf(row),
      systems: row.systems
        .map((l) => ({
          id: l.system.id,
          name: l.system.name,
          otherClient: l.system.clientId !== row.clientId,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'ko')),
      active: row.active,
      version: row.version,
      unknownCount: unknownCountOf(factsOf(row)),
      updatedAt: row.updatedAt.toISOString(),
    }
  }

  private fields(input: SolutionInput) {
    return {
      technologyId: input.technologyId,
      priority: input.priority ?? null,
      activex: input.activex,
      ...Object.fromEntries(ANSWER_FIELDS.map((f) => [f, input[f]])),
      ...Object.fromEntries(
        (Object.entries(TEXT_FIELDS) as [TextField, number][]).map(([f, max]) => [f, clean(input[f], max)]),
      ),
    } as Record<AnswerField, Answer> &
      Record<TextField, string | null> & {
        technologyId: string
        priority: SolutionPriority | null
        activex: boolean
      }
  }

  private canEdit(actor: Subject, client: { active: boolean; division: { code: string } }): boolean {
    return client.active && canEditStack(actor, client.division.code as DivisionCode)
  }

  private async readable(actor: Subject, clientId: string) {
    const client = await this.db.client.client.findUnique({
      where: { id: clientId },
      select: { id: true, name: true, active: true, division: { select: { code: true, name: true } } },
    })
    if (!client || !seesDivision(actor, client.division.code as DivisionCode))
      throw new DomainError('not-found', '고객사 없음')
    return client
  }

  private async writable(actor: Subject, clientId: string) {
    const client = await this.readable(actor, clientId)
    if (!canEditStack(actor, client.division.code as DivisionCode))
      throw new DomainError('forbidden', '이 고객사의 솔루션 제약을 고칠 권한 없음')
    if (!client.active) throw new DomainError('conflict', '사용 중지된 고객사는 고칠 수 없습니다')
    return client
  }

  private async solution(clientId: string, solutionId: string): Promise<SolutionRow> {
    const row = await this.db.client.clientSolution.findUnique({
      where: { id: solutionId },
      select: solutionSelect,
    })
    if (!row || row.clientId !== clientId) throw new DomainError('not-found', '솔루션 없음')
    return row
  }

  private async requireTechnology(technologyId: string): Promise<void> {
    const found = await this.db.client.technology.count({
      where: { id: technologyId, active: true, mergedIntoId: null },
    })
    if (found === 0)
      throw new DomainError('validation', '없거나 쓰지 않는 기술입니다', {
        errors: [{ field: 'technologyId', message: '없거나 쓰지 않는 기술' }],
      })
  }

  /**
   * 사용 시스템은 그 고객사 시스템만. 고칠 때 이미 연결된 '고객사 다름' 시스템은 그대로 두어도 된다
   * (사람이 빼도록 안내만 한다)
   */
  private async requireSystems(
    clientId: string,
    ids: readonly string[],
    kept: SolutionRow['systems'] = [],
  ): Promise<string[]> {
    const unique = [...new Set(ids)]
    if (unique.length === 0) return []
    const found = await this.db.client.system.findMany({
      where: { id: { in: unique }, clientId, mergedIntoId: null },
      select: { id: true },
    })
    const allowed = new Set([...found.map((s) => s.id), ...kept.map((l) => l.system.id)])
    const unknown = unique.filter((id) => !allowed.has(id))
    if (unknown.length > 0)
      throw new DomainError('validation', '이 고객사의 시스템만 고를 수 있습니다', {
        errors: [{ field: 'systemIds', message: '이 고객사의 시스템이 아님' }],
      })
    return unique
  }
}

/** 감사 기록용 요약 */
function auditSummary(view: SolutionView) {
  return {
    technology: view.technology.name,
    productVersion: view.productVersion,
    vendor: view.vendor,
    priority: view.priority,
    systems: view.systems.map((s) => s.name),
    answers: Object.fromEntries(ANSWER_FIELDS.map((f) => [f, view[f]])),
  }
}
