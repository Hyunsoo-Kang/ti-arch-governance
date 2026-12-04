/**
 * 도구 입력의 공개 모양(헌장 설계 원칙 6). 도구 인자는 모델이 만든 값이라 모양을 믿지 않는다 — 경계에서 한 번 읽어
 * 화면이 쓰는 필드만 문자열로 내보낸다. 원본 args는 감사 표시용으로만 남긴다.
 */
export interface ToolInput {
  query: string | null
  citation: string | null
  divisionCode: string | null
  projectCode: string | null
  /** get_system: 이름, 없으면 systemId */
  system: string | null
  /** check_technologies: 기술 이름 */
  names: string[]
}

function text(args: Record<string, unknown>, key: string): string | null {
  const value = args[key]
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

export function toolInputOf(args: unknown): ToolInput {
  const record = typeof args === 'object' && args !== null ? (args as Record<string, unknown>) : {}
  const names = Array.isArray(record['names'])
    ? record['names']
        .filter((v): v is string => typeof v === 'string' && v.trim() !== '')
        .map((v) => v.trim())
    : []
  return {
    query: text(record, 'query'),
    citation: text(record, 'citation'),
    divisionCode: text(record, 'divisionCode'),
    projectCode: text(record, 'projectCode'),
    system: text(record, 'name') ?? text(record, 'systemId'),
    names,
  }
}
