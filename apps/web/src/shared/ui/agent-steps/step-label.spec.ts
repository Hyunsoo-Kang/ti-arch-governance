import { describe, expect, it } from 'vitest'
import { type StepLabelText, stepLabel, type ToolInput } from './step-label'

const STEP_LABEL_KO: StepLabelText = {
  search: (query) => `산출물 검색: ‘${query}’`,
  searchAll: '산출물 검색',
  getArtifact: (citation) => `${citation} 읽기`,
  getProject: (div, code) => `프로젝트 ${div}/${code} 보기`,
  getSystem: (name) => `시스템 ${name} 보기`,
  checkTechnologies: (names) => `기준선 판정: ${names}`,
  getAdvice: '보고 있는 AI 권고 읽기',
  more: (n) => ` 외 ${n}`,
}

const empty: ToolInput = {
  query: null,
  citation: null,
  divisionCode: null,
  projectCode: null,
  system: null,
  names: [],
}
const label = (tool: string, input: Partial<ToolInput>) =>
  stepLabel(tool, { ...empty, ...input }, STEP_LABEL_KO)

describe('stepLabel (ui-motion 단계 라벨)', () => {
  it('산출물 검색', () => {
    expect(label('search_artifacts', { query: 'CentOS' })).toBe('산출물 검색: ‘CentOS’')
    expect(label('search_artifacts', {})).toBe('산출물 검색')
  })

  it('산출물 읽기·프로젝트·시스템', () => {
    expect(label('get_artifact', { citation: 'BSL-TA-0003@v2' })).toBe('BSL-TA-0003@v2 읽기')
    expect(label('get_project', { divisionCode: 'IT', projectCode: 'P-01' })).toBe('프로젝트 IT/P-01 보기')
    expect(label('get_system', { system: '주문 시스템' })).toBe('시스템 주문 시스템 보기')
  })

  it('기준선 판정은 이름 3개까지, 나머지는 "외 n"', () => {
    expect(label('check_technologies', { names: ['CentOS'] })).toBe('기준선 판정: CentOS')
    expect(label('check_technologies', { names: ['A', 'B', 'C', 'D', 'E'] })).toBe(
      '기준선 판정: A, B, C 외 2',
    )
  })

  it('모르는 도구·빈 입력은 도구 이름으로(모양이 틀린 인자는 서버가 이미 걸렀다)', () => {
    expect(label('fetch_weather', { query: 'Seoul' })).toBe('fetch_weather')
    expect(label('get_artifact', {})).toBe('get_artifact')
    expect(label('check_technologies', {})).toBe('check_technologies')
  })
})
