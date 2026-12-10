import { describe, expect, it } from 'vitest'
import {
  citedHref,
  EMPTY_RESPONSE,
  filledImpacts,
  hasException,
  hasResponse,
  responseRows,
} from './body-model'
import { isRequirementDraft } from '../editor/editor-model'
import { responseLines } from '../principle-sections'

describe('citedHref', () => {
  it('links ADR and review citations to their version', () => {
    expect(citedHref('ADR-0003@v1')).toBe('/adrs/ADR-0003?v=1')
    expect(citedHref('REV-0002@v4')).toBe('/reviews/REV-0002?v=4')
  })

  it('returns null for other citations', () => {
    expect(citedHref('PRN-TA-0001@v1')).toBeNull()
    expect(citedHref('ADR-0003')).toBeNull()
  })
})

describe('body helpers', () => {
  it('keeps only impacts with text', () => {
    expect(filledImpacts({ organization: ' ', technology: 'x', cost: '' })).toEqual(['technology'])
  })

  it('treats blank exceptions as none', () => {
    expect(hasException({ conditions: ' ', process: '' })).toBe(false)
    expect(hasException({ conditions: '', process: 'ask' })).toBe(true)
  })
})

describe('대응 전략(061)', () => {
  const r = {
    goal: '오픈일 역산',
    strategies: [{ title: '일정 중심', detail: '거꾸로 계획' }],
    tasks: [{ title: '분석', detail: '' }],
    risks: [{ risk: '부하', mitigation: '전담팀' }],
  }
  it('행 수와 채움 여부', () => {
    expect(responseRows(r)).toBe(3)
    expect(hasResponse(EMPTY_RESPONSE)).toBe(false)
    expect(hasResponse({ ...EMPTY_RESPONSE, goal: ' x ' })).toBe(true)
  })
  it('비교용 글', () => {
    expect(responseLines(r)).toBe(
      '목표: 오픈일 역산\n• 전략 일정 중심: 거꾸로 계획\n• Task 분석\n• 위험 부하 → 전담팀',
    )
  })
  it('요구사항 원칙: 고객사 범위 + [번호] 이름', () => {
    const base = { statement: '', rationale: '', implications: '' }
    expect(
      isRequirementDraft({ ...base, name: '[EOS-1] 일정', scope: { kind: 'clients', ids: ['a'] } }),
    ).toBe(true)
    expect(isRequirementDraft({ ...base, name: '[EOS-1] 일정', scope: { kind: 'common' } })).toBe(false)
    expect(isRequirementDraft({ ...base, name: '일정', scope: { kind: 'clients', ids: ['a'] } })).toBe(false)
  })
})
