// 도구 호출 → 단계 라벨(contracts/ui-motion.md). 문구는 템플릿 함수로 받아 i18n을 나중에 끼울 수 있게 한다.

export interface StepLabelText {
  search: (query: string) => string
  searchAll: string
  getArtifact: (citation: string) => string
  getProject: (divisionCode: string, projectCode: string) => string
  getSystem: (name: string) => string
  checkTechnologies: (names: string) => string
  /** 이름이 많을 때 뒤에 붙는 "외 n" */
  more: (n: number) => string
}

export const STEP_LABEL_KO: StepLabelText = {
  search: (query) => `산출물 검색: ‘${query}’`,
  searchAll: '산출물 검색',
  getArtifact: (citation) => `${citation} 읽기`,
  getProject: (div, code) => `프로젝트 ${div}/${code} 보기`,
  getSystem: (name) => `시스템 ${name} 보기`,
  checkTechnologies: (names) => `기준선 판정: ${names}`,
  more: (n) => ` 외 ${n}`,
}

const MAX_NAMES = 3

// 도구 인자는 모델이 만든 값이라 모양을 믿지 않는다
function field(args: unknown, key: string): string {
  if (typeof args !== 'object' || args === null) return ''
  const value: unknown = (args as Record<string, unknown>)[key]
  return typeof value === 'string' ? value.trim() : ''
}

function stringList(args: unknown, key: string): string[] {
  if (typeof args !== 'object' || args === null) return []
  const value: unknown = (args as Record<string, unknown>)[key]
  if (!Array.isArray(value)) return []
  return value.filter((v): v is string => typeof v === 'string' && v.trim() !== '').map((v) => v.trim())
}

export function stepLabel(tool: string, args: unknown, t: StepLabelText): string {
  switch (tool) {
    case 'search_artifacts': {
      const query = field(args, 'query')
      return query ? t.search(query) : t.searchAll
    }
    case 'get_artifact': {
      const citation = field(args, 'citation')
      return citation ? t.getArtifact(citation) : tool
    }
    case 'get_project': {
      const div = field(args, 'divisionCode')
      const code = field(args, 'projectCode')
      return div || code ? t.getProject(div, code) : tool
    }
    case 'get_system': {
      const name = field(args, 'name') || field(args, 'systemId')
      return name ? t.getSystem(name) : tool
    }
    case 'check_technologies': {
      const names = stringList(args, 'names')
      if (names.length === 0) return tool
      const shown = names.slice(0, MAX_NAMES).join(', ')
      const rest = names.length - MAX_NAMES
      return t.checkTechnologies(rest > 0 ? shown + t.more(rest) : shown)
    }
    default:
      return tool
  }
}
