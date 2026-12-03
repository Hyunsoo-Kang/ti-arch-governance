import type { Schemas } from '@tig/api-client'
import { type CategoryOption, templateOf } from '@/shared/ui/category-picker'
import type { Level } from '../level-badge'
import type { CustomSpec } from '../spec-fields'

export type ItemView = Schemas['ItemDto']
type Relation = Schemas['TechnologyRelationDto']

/** 동작 기반·제공 대상이 유효 항목에 없을 때 함께 정할 기술 제안 */
export interface Suggestion {
  id: string
  name: string
  kind: Relation['kind']
  versionNote: string | null
}

/** key는 화면에서만 쓰는 식별자, no는 서버가 매긴 항목 번호다 */
export interface DraftItem {
  key: string
  no?: number
  technologyId: string
  technologyName: string
  categoryId: string
  minVersion: string
  maxVersion: string
  level: Level
  sunsetOn: string
  description: string
  replacementNo: number | null
  open: boolean
  specValues: Record<string, string>
  customSpecs: CustomSpec[]
  /** 화면 전용: 제안·대체 후보 정렬 */
  relations: Relation[]
}

/** 빈 값과 현재 틀에 없는 칸은 뺀다 */
export function specsOf(item: DraftItem, categories: readonly CategoryOption[]) {
  const template = templateOf(categories, item.categoryId)
  return [
    ...template
      .filter((f) => (item.specValues[f.key] ?? '').trim())
      .map((f) => ({ key: f.key, value: (item.specValues[f.key] ?? '').trim() })),
    ...item.customSpecs
      .filter((c) => c.label.trim() && c.value.trim())
      .map((c) => ({ key: null, label: c.label.trim(), value: c.value.trim() })),
  ]
}

export function specStateOf(specs: ItemView['specs']): Pick<DraftItem, 'specValues' | 'customSpecs'> {
  return {
    specValues: Object.fromEntries(specs.flatMap((s) => (s.key ? [[s.key, s.value]] : []))),
    customSpecs: specs
      .filter((s) => !s.key)
      .map((s) => ({ id: crypto.randomUUID(), label: s.label, value: s.value })),
  }
}

export function newKey(): string {
  return crypto.randomUUID()
}

export function blankItem(overrides: Partial<DraftItem> = {}): DraftItem {
  return {
    key: newKey(),
    technologyId: '',
    technologyName: '',
    categoryId: '',
    minVersion: '',
    maxVersion: '',
    level: 'standard',
    sunsetOn: '',
    description: '',
    replacementNo: null,
    open: false,
    specValues: {},
    customSpecs: [],
    relations: [],
    ...overrides,
  }
}

export const isRetiring = (level: Level) => level === 'sunset' || level === 'prohibited'

/** 유효 항목(present)에 없는 동작 기반·제공 대상 기술을 제안한다 */
export function suggestionsFor(item: DraftItem, present: ReadonlySet<string>): Suggestion[] {
  if (isRetiring(item.level)) return []
  return item.relations
    .filter((r) => r.direction === 'out' && (r.kind === 'runs_on' || r.kind === 'provided_by'))
    .filter((r) => !present.has(r.technology.id))
    .map((r) => ({ id: r.technology.id, name: r.technology.name, kind: r.kind, versionNote: r.versionNote }))
}

const REPLACEMENT_LEVELS: readonly Level[] = ['standard', 'allowed', 'assess']

/** 후속 관계(다른 기술 → 이 기술 succeeds)가 있는 항목을 대체 후보 맨 앞에 둔다 */
export function replacementCandidates(item: DraftItem, items: DraftItem[]) {
  const successors = new Set(
    item.relations.filter((r) => r.kind === 'succeeds' && r.direction === 'in').map((r) => r.technology.id),
  )
  const candidates = items
    .filter(
      (other) => other.key !== item.key && other.no !== undefined && REPLACEMENT_LEVELS.includes(other.level),
    )
    .sort((a, b) => Number(successors.has(b.technologyId)) - Number(successors.has(a.technologyId)))
  return { candidates, successors }
}
