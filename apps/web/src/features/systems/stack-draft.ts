import type { Schemas } from '@tig/api-client'

export type ServerRole = Schemas['ServerRole']
export type ServerEnvironment = Schemas['ServerEnvironment']
export const SERVER_ROLES: readonly ServerRole[] = ['web', 'was', 'app', 'db', 'batch', 'other']
export const SERVER_ENVIRONMENTS: readonly ServerEnvironment[] = ['prod', 'stage', 'dev']

export interface ComponentDraft {
  key: string
  technology: { id: string; name: string } | null
  version: string
  note: string
}

export interface ServerDraft {
  key: string
  role: ServerRole
  environment: ServerEnvironment
  name: string
  count: string
  cpuCores: string
  memoryGb: string
  components: ComponentDraft[]
}

export type StackError = 'errorName' | 'errorTechnology' | 'errorVersion' | 'errorDuplicate'

const VERSION = /^[0-9][0-9A-Za-z.+_-]*$/
let seq = 0
export const newKey = () => `k${++seq}`

export const emptyComponent = (): ComponentDraft => ({
  key: newKey(),
  technology: null,
  version: '',
  note: '',
})

export const emptyServer = (role: ServerRole = 'was'): ServerDraft => ({
  key: newKey(),
  role,
  environment: 'prod',
  name: '',
  count: '1',
  cpuCores: '',
  memoryGb: '',
  components: [emptyComponent()],
})

export function draftFrom(stack: Schemas['SystemStackDto']): ServerDraft[] {
  return stack.servers.map((s) => ({
    key: newKey(),
    role: s.role,
    environment: s.environment,
    name: s.name,
    count: String(s.count),
    cpuCores: s.cpuCores === null ? '' : String(s.cpuCores),
    memoryGb: s.memoryGb === null ? '' : String(s.memoryGb),
    components: s.components.map((c) => ({
      key: newKey(),
      technology: { id: c.technology.id, name: c.technology.name },
      version: c.version,
      note: c.note ?? '',
    })),
  }))
}

/** 칸마다 틀린 곳: 열쇠는 서버 key 또는 `서버key/구성key/칸` */
export function stackErrors(servers: readonly ServerDraft[]): Map<string, StackError> {
  const errors = new Map<string, StackError>()
  for (const s of servers) {
    if (!s.name.trim()) errors.set(`${s.key}/name`, 'errorName')
    const seen = new Set<string>()
    for (const c of s.components) {
      if (!c.technology) errors.set(`${s.key}/${c.key}/technology`, 'errorTechnology')
      else if (seen.has(c.technology.id)) errors.set(`${s.key}/${c.key}/technology`, 'errorDuplicate')
      else seen.add(c.technology.id)
      if (!VERSION.test(c.version.trim())) errors.set(`${s.key}/${c.key}/version`, 'errorVersion')
    }
  }
  return errors
}

const intOrNull = (value: string): number | null => {
  const n = Number.parseInt(value, 10)
  return Number.isFinite(n) && n > 0 ? n : null
}

export function stackBody(servers: readonly ServerDraft[], version: number): Schemas['SaveSystemStackDto'] {
  return {
    version,
    servers: servers.map((s) => ({
      role: s.role,
      environment: s.environment,
      name: s.name.trim(),
      count: intOrNull(s.count) ?? 1,
      cpuCores: intOrNull(s.cpuCores),
      memoryGb: intOrNull(s.memoryGb),
      components: s.components.flatMap((c) =>
        c.technology
          ? [{ technologyId: c.technology.id, version: c.version.trim(), note: c.note.trim() || null }]
          : [],
      ),
    })),
  }
}
