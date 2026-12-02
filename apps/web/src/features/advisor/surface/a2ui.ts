import type { Schemas } from '@tig/api-client'

export type AdviceSurface = Schemas['AdviceSurfaceDto']
export type SurfaceComponent = Schemas['GovernanceComponentDto']
export type ComponentName = Schemas['GovernanceComponentName']
export type SurfaceData = Schemas['AdviceSurfaceDataDto']
export type SurfaceClaim = SurfaceData['claims'][string]
export type SurfaceSection = SurfaceClaim['section']
export type ActionName = Schemas['SurfaceActionEventDto']['name']
export type ActionContext = NonNullable<Schemas['SurfaceActionEventDto']['context']>
export type Binding = string | Schemas['PathBindingDto'] | undefined

export const CATALOG_ID = 'https://tig.local/a2ui/governance/v1'
/** 렌더러가 아는 카탈로그 큰 판. 모르는 판이면 기본 보기로 돌린다 */
export const CATALOG_MAJOR = '1'
/** 서버 한도와 같은 깊이. 서버가 이미 걸렀지만 렌더러가 무한히 내려가지 않게 */
const MAX_DEPTH = 8

export const COMPONENTS: ReadonlySet<ComponentName> = new Set<ComponentName>([
  'Column',
  'Row',
  'Tabs',
  'Section',
  'Summary',
  'ScopeNote',
  'VerifiedDial',
  'ClaimList',
  'TechVerdictTable',
  'AlternativesCompare',
  'DecisionList',
  'SimilarList',
  'RiskTable',
  'Highlight',
  'ActionBar',
  'Button',
  'Divider',
  'RemainingClaims',
])

export interface SurfaceNode {
  id: string
  component: SurfaceComponent
  children: SurfaceNode[]
  /** root에서의 깊이(root = 0) */
  depth: number
}

export interface SurfaceState {
  surfaceId: string
  components: ReadonlyMap<string, SurfaceComponent>
  data: SurfaceData
  /** root부터 그릴 트리. root가 없거나 모르는 컴포넌트면 null */
  tree: SurfaceNode | null
}

/** JSON Pointer(RFC 6901) 한 토큰 풀기: ~1 → /, ~0 → ~ 순서가 중요하다 */
function unescapeToken(token: string): string {
  return token.replace(/~1/g, '/').replace(/~0/g, '~')
}

/** `/a/b` 경로로 값 찾기. 없으면 undefined. 프로토타입 속성은 따라가지 않는다 */
export function resolvePointer(root: unknown, pointer: string): unknown {
  if (pointer === '' || pointer === '/') return root
  if (!pointer.startsWith('/')) return undefined
  let current: unknown = root
  for (const raw of pointer.slice(1).split('/')) {
    const token = unescapeToken(raw)
    if (Array.isArray(current)) {
      if (!/^(0|[1-9][0-9]*)$/.test(token)) return undefined
      current = current[Number(token)]
    } else if (current !== null && typeof current === 'object' && Object.hasOwn(current, token)) {
      current = (current as Record<string, unknown>)[token]
    } else {
      return undefined
    }
  }
  return current
}

/** 속성 값: 글자면 그대로, `{"@path"}`면 데이터 모델에서 */
export function resolve(data: SurfaceData, binding: Binding): unknown {
  if (binding === undefined) return undefined
  if (typeof binding === 'string') return binding
  return resolvePointer(data, binding['@path'])
}

/** 컴포넌트가 가리키는 자식 id(children·child·tabs[].child), 나열 순서대로 */
export function childrenOf(component: SurfaceComponent): string[] {
  if (component.component === 'Tabs') return (component.tabs ?? []).map((tab) => tab.child)
  if (component.children) return component.children
  return component.child ? [component.child] : []
}

/** 데이터 모델에 있는 주장만, 주어진 순서대로 */
export function claimsOf(data: SurfaceData, keys: readonly string[] | undefined): SurfaceClaim[] {
  return (keys ?? []).flatMap((key) => {
    const claim = Object.hasOwn(data.claims, key) ? data.claims[key] : undefined
    return claim ? [claim] : []
  })
}

/**
 * 인접 목록 → 트리. 없는 id·모르는 컴포넌트·순환·이미 그린 노드·깊이 초과는 조용히 건너뛴다(서버가 이미 걸렀지만 방어).
 * 한 노드는 한 번만 그린다(같은 주장이 두 번 보이지 않게, SC-003).
 */
export function buildTree(components: ReadonlyMap<string, SurfaceComponent>): SurfaceNode | null {
  const seen = new Set<string>()
  const visit = (id: string, depth: number): SurfaceNode | null => {
    const component = components.get(id)
    if (!component || !COMPONENTS.has(component.component) || seen.has(id) || depth > MAX_DEPTH) return null
    seen.add(id)
    const children = childrenOf(component).flatMap((child) => {
      const node = visit(child, depth + 1)
      return node ? [node] : []
    })
    return { id, component, children, depth }
  }
  return visit('root', 0)
}

/** 판 문자열의 큰 번호 */
function major(version: string): string {
  return version.split('.')[0] ?? ''
}

/** 응답의 메시지 세 개 → 화면 상태. 카탈로그·판·표면 id가 맞지 않으면 null(기본 보기로) */
export function buildSurface(surface: AdviceSurface): SurfaceState | null {
  const { create, components, data } = surface
  const surfaceId = create.createSurface.surfaceId
  if (
    // 응답 타입은 1.0 고정이지만 저장된 옛 판이 올 수 있어 실행 때 확인한다
    (create.version as string) !== '1.0' ||
    create.createSurface.catalogId !== CATALOG_ID ||
    surface.catalogId !== CATALOG_ID ||
    major(surface.catalogVersion) !== CATALOG_MAJOR ||
    components.updateComponents.surfaceId !== surfaceId ||
    data.updateDataModel.surfaceId !== surfaceId
  ) {
    return null
  }
  const byId = new Map<string, SurfaceComponent>()
  for (const component of components.updateComponents.components) {
    // 같은 id가 또 오면 앞의 것을 둔다(서버 검사와 같은 규칙)
    if (!byId.has(component.id)) byId.set(component.id, component)
  }
  return { surfaceId, components: byId, data: data.updateDataModel.value, tree: buildTree(byId) }
}

/** 그릴 순서(깊이 우선) = 읽기 순서(FR-015) */
export function renderOrder(tree: SurfaceNode | null): string[] {
  if (!tree) return []
  const out: string[] = []
  const walk = (node: SurfaceNode) => {
    out.push(node.id)
    node.children.forEach(walk)
  }
  walk(tree)
  return out
}

/** 하위 트리에서 가리키는 주장 key(처음 나온 순서). 제목 없는 Section의 기본 제목을 고를 때 쓴다 */
export function claimKeysIn(node: SurfaceNode): string[] {
  const own = [...(node.component.claims ?? []), ...(node.component.claim ? [node.component.claim] : [])]
  return [...own, ...node.children.flatMap(claimKeysIn)]
}

/** 하위 트리 안에 주어진 컴포넌트가 있는지 */
export function contains(node: SurfaceNode | null, name: ComponentName): boolean {
  if (!node) return false
  return node.component.component === name || node.children.some((child) => contains(child, name))
}

/** 결과 화면 안 주장 앵커 id(동작이 이 주장으로 옮겨 갈 때) */
export function claimAnchor(key: string): string {
  return `surface-claim-${key}`
}
