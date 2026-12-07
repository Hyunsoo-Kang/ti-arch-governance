import type { Schemas } from '@tig/api-client'

// 문구는 템플릿 함수로 받아 i18n을 끼울 수 있게 한다

export interface StepLabelText {
  search: (query: string) => string
  searchAll: string
  getArtifact: (citation: string) => string
  getProject: (divisionCode: string, projectCode: string) => string
  getSystem: (name: string) => string
  checkTechnologies: (names: string) => string
  /** 보고 있는 AI 권고 읽기(047) */
  getAdvice: string
  /** 이름이 많을 때 뒤에 붙는 "외 n" */
  more: (n: number) => string
}

const MAX_NAMES = 3

/** 서버가 도구 인자를 읽어 정리한 입력(ToolInputDto). 모델 원본 args는 여기서 다루지 않는다 */
export type ToolInput = Schemas['ToolInputDto']

export function stepLabel(tool: string, input: ToolInput, t: StepLabelText): string {
  switch (tool) {
    case 'search_artifacts':
      return input.query ? t.search(input.query) : t.searchAll
    case 'get_artifact':
      return input.citation ? t.getArtifact(input.citation) : tool
    case 'get_project':
      return input.divisionCode || input.projectCode
        ? t.getProject(input.divisionCode ?? '', input.projectCode ?? '')
        : tool
    case 'get_system':
      return input.system ? t.getSystem(input.system) : tool
    case 'get_advice':
      return t.getAdvice
    case 'check_technologies': {
      if (input.names.length === 0) return tool
      const shown = input.names.slice(0, MAX_NAMES).join(', ')
      const rest = input.names.length - MAX_NAMES
      return t.checkTechnologies(rest > 0 ? shown + t.more(rest) : shown)
    }
    default:
      return tool
  }
}
