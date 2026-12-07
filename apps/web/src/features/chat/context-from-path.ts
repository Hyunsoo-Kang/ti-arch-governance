// 화면 경로 → 채팅 맥락(research R4). 화면마다 등록하지 않고 경로 규칙 하나로 뽑는다.

type ChatContextKind = 'artifact' | 'project' | 'system' | 'advice'

interface PathContext {
  kind: ChatContextKind
  ref: string
}

/** 경로 첫 마디 → 그 화면이 다루는 산출물 코드 접두사. 접두사가 어긋난 주소는 맥락으로 쓰지 않는다. */
const ARTIFACT_PREFIX: Record<string, string> = {
  adrs: 'ADR',
  principles: 'PRN',
  baselines: 'BSL',
  reviews: 'REV',
  compliance: 'CMP',
}

/** 버전 없이 같은 산출물로 보는 하위 화면(편집 중인 초안 포함) */
const SUB_PAGES = new Set(['edit', 'compare', 'graph', 'judge', 'self-check'])

const POSITIVE_INT = /^[1-9]\d*$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function decode(segment: string): string | null {
  try {
    return decodeURIComponent(segment)
  } catch {
    return null
  }
}

function isCode(code: string, prefix: string): boolean {
  return new RegExp(`^${prefix}(?:-[A-Z0-9]+)+$`).test(code)
}

function artifactContext(prefix: string, rest: string[], search: URLSearchParams): PathContext | null {
  const [rawCode, ...tail] = rest
  const code = rawCode === undefined ? null : decode(rawCode)
  if (!code || !isCode(code, prefix)) return null

  if (tail.length === 0) {
    // ADR만 버전을 쿼리(?v=)로 고른다(citationHref와 같은 주소 모양)
    const v = prefix === 'ADR' ? search.get('v') : null
    return { kind: 'artifact', ref: v && POSITIVE_INT.test(v) ? `${code}@v${v}` : code }
  }
  if (prefix !== 'ADR' && tail[0] === 'v') {
    const n = tail[1]
    if (tail.length === 2 && n !== undefined && POSITIVE_INT.test(n))
      return { kind: 'artifact', ref: `${code}@v${n}` }
    return null
  }
  if (tail.length === 1 && tail[0] !== undefined && SUB_PAGES.has(tail[0]))
    return { kind: 'artifact', ref: code }
  return null
}

export function contextFromPath(pathname: string, search: URLSearchParams): PathContext | null {
  const segments = pathname.split('?')[0]?.split('/').filter(Boolean) ?? []
  const [head, ...rest] = segments
  if (head === undefined) return null

  const prefix = ARTIFACT_PREFIX[head]
  if (prefix) return artifactContext(prefix, rest, search)

  if (head === 'projects' && rest.length === 1 && rest[0] !== undefined) {
    const id = decode(rest[0])
    return id ? { kind: 'project', ref: id } : null
  }
  // 시스템은 하위 탭(compliance·reviews 등)에서도 같은 시스템을 본다
  if (head === 'systems' && rest[0] !== undefined) {
    const id = decode(rest[0])
    return id ? { kind: 'system', ref: id } : null
  }
  // AI 권고 결과(047): /advisor/{요청 id}만 — 새 요청·목록·설정 화면은 맥락이 없다
  if (head === 'advisor' && rest.length === 1 && rest[0] !== undefined && UUID.test(rest[0]))
    return { kind: 'advice', ref: rest[0] }
  return null
}
