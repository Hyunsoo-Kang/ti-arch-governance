import { describe, expect, it } from 'vitest'
import { STEP_LABEL_KO, stepLabel } from './step-label'

const label = (tool: string, args: unknown) => stepLabel(tool, args, STEP_LABEL_KO)

describe('stepLabel (ui-motion 단계 라벨)', () => {
  it('산출물 검색', () => {
    expect(label('search_artifacts', { query: 'CentOS' })).toBe('산출물 검색: ‘CentOS’')
    expect(label('search_artifacts', { query: '  ' })).toBe('산출물 검색')
    expect(label('search_artifacts', {})).toBe('산출물 검색')
  })

  it('산출물 읽기·프로젝트·시스템', () => {
    expect(label('get_artifact', { citation: 'BSL-TA-0003@v2' })).toBe('BSL-TA-0003@v2 읽기')
    expect(label('get_project', { divisionCode: 'IT', projectCode: 'P-01' })).toBe('프로젝트 IT/P-01 보기')
    expect(label('get_system', { name: '주문 시스템' })).toBe('시스템 주문 시스템 보기')
    expect(label('get_system', { systemId: 'sys-9' })).toBe('시스템 sys-9 보기')
  })

  it('기준선 판정은 이름 3개까지, 나머지는 "외 n"', () => {
    expect(label('check_technologies', { names: ['CentOS'] })).toBe('기준선 판정: CentOS')
    expect(label('check_technologies', { names: ['A', 'B', 'C', 'D', 'E'] })).toBe(
      '기준선 판정: A, B, C 외 2',
    )
  })

  it('모르는 도구·이상한 인자는 도구 이름으로', () => {
    expect(label('fetch_weather', { city: 'Seoul' })).toBe('fetch_weather')
    expect(label('get_artifact', null)).toBe('get_artifact')
    expect(label('get_artifact', { citation: 42 })).toBe('get_artifact')
    expect(label('check_technologies', { names: 'CentOS' })).toBe('check_technologies')
    expect(label('check_technologies', { names: [1, '', 'Redis'] })).toBe('기준선 판정: Redis')
  })
})
