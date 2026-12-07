import { type DivisionCode, hasRole, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'

export const SERVER_ROLES = ['web', 'was', 'app', 'db', 'batch', 'other'] as const
export type ServerRole = (typeof SERVER_ROLES)[number]
export const SERVER_ENVIRONMENTS = ['prod', 'stage', 'dev'] as const
export type ServerEnvironment = (typeof SERVER_ENVIRONMENTS)[number]

export const STACK_LIMITS = { servers: 30, components: 30, name: 60, version: 40, note: 100 } as const

export interface ComponentInput {
  technologyId: string
  version: string
  note?: string | null | undefined
}

export interface ServerInput {
  role: ServerRole
  environment: ServerEnvironment
  name: string
  count: number
  cpuCores?: number | null | undefined
  memoryGb?: number | null | undefined
  components: ComponentInput[]
}

/** 설치 버전: 숫자로 시작하고 점·하이픈·밑줄·플러스로 이어진다(예 8.5.4, 3.2.5, 19.21.0.0, 9.0.80, 1.24.0-r1) */
const VERSION = /^[0-9][0-9A-Za-z.+_-]*$/

const fail = (field: string, message: string): never => {
  throw new DomainError('validation', message, { errors: [{ field, message }] })
}

/** 서버 구성 입력을 다듬고 검사한다. 틀린 곳은 필드 경로(servers[0].components[1].version)로 알린다 */
export function checkStack(servers: readonly ServerInput[]): ServerInput[] {
  if (servers.length > STACK_LIMITS.servers) fail('servers', `서버는 ${STACK_LIMITS.servers}개까지입니다`)
  return servers.map((server, i) => {
    const at = `servers[${i}]`
    const name = server.name.trim()
    if (!name || name.length > STACK_LIMITS.name)
      fail(`${at}.name`, `서버 이름은 1~${STACK_LIMITS.name}자입니다`)
    if (server.components.length > STACK_LIMITS.components)
      fail(`${at}.components`, `구성 요소는 서버마다 ${STACK_LIMITS.components}개까지입니다`)
    const seen = new Set<string>()
    const components = server.components.map((component, j) => {
      const path = `${at}.components[${j}]`
      const version = component.version.trim()
      if (!version || version.length > STACK_LIMITS.version || !VERSION.test(version))
        fail(`${path}.version`, '버전은 숫자로 시작하는 정확한 설치 버전입니다(예 8.5.4)')
      if (seen.has(component.technologyId))
        fail(`${path}.technologyId`, '같은 서버에 같은 기술이 두 번 있습니다')
      seen.add(component.technologyId)
      const note = component.note?.trim() || null
      if (note && note.length > STACK_LIMITS.note)
        fail(`${path}.note`, `메모는 ${STACK_LIMITS.note}자까지입니다`)
      return { technologyId: component.technologyId, version, note }
    })
    return {
      role: server.role,
      environment: server.environment,
      name,
      count: server.count,
      cpuCores: server.cpuCores ?? null,
      memoryGb: server.memoryGb ?? null,
      components,
    }
  })
}

/** 서버 구성은 관리자, 그 부문 아키텍트·수행팀이 고친다(실제 구성을 아는 사람) */
export function canEditStack(subject: Subject, division: DivisionCode): boolean {
  if (!subject.active) return false
  if (hasRole(subject, 'admin')) return true
  return subject.assignments.some(
    (a) => (a.role === 'architect' || a.role === 'delivery') && a.divisionCode === division,
  )
}
