import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import {
  emptyBody,
  emptyBodyV2,
  fitResponse,
  fromV1,
  hasResponse,
  parseAnyBody,
  parseBody,
  parseBodyV2,
  parseScope,
  plainTextOf,
  plainTextOfAny,
  PRINCIPLE_SCHEMA,
  PRINCIPLE_SCHEMA_V1,
  type PrincipleScope,
  requireComplete,
  requireCompleteV2,
  responseOf,
  scopeDivisions,
  scopeFrom,
  summaryOf,
  summaryOfAny,
} from './principle-body.js'

const errorsOf = (fn: () => unknown) => {
  try {
    fn()
    return null
  } catch (error) {
    return error instanceof DomainError ? (error.details.errors ?? []).map((e) => e.field) : String(error)
  }
}

const body = {
  statement: '새 시스템은 관리형 서비스를 먼저 검토한다.',
  rationale: '운영 부담을 줄인다.',
  implications: '- 예외는 ADR로 남긴다',
  scope: { kind: 'divisions', codes: ['FIN', 'AIR'] },
}

describe('원칙 본문 principle@1 (data-model.md)', () => {
  it('네 항목과 범위를 받는다', () => {
    expect(parseBody(body)).toEqual({ ...body, scope: { kind: 'divisions', codes: ['AIR', 'FIN'] } })
    expect(parseBody({ ...body, scope: { kind: 'common' } }).scope).toEqual({ kind: 'common' })
  })

  it('항목은 각 10,000자 이하이고 범위는 비지 않으며 전사 공통을 섞지 않는다', () => {
    expect(errorsOf(() => parseBody({ ...body, rationale: '가'.repeat(10001) }))).toEqual(['rationale'])
    expect(errorsOf(() => parseBody({ ...body, scope: { kind: 'divisions', codes: [] } }))).toEqual(['scope'])
    expect(errorsOf(() => parseBody({ ...body, scope: { kind: 'divisions', codes: ['COMMON'] } }))).toEqual([
      'scope',
    ])
    expect(errorsOf(() => parseBody({ ...body, extra: 1 }))).toEqual(['body'])
  })

  it('임시 저장은 빈 항목을 허용하고 검토 요청은 이름·네 항목을 모두 요구한다', () => {
    const draft = parseBody({ ...emptyBody({ kind: 'common' }), statement: '서술만' })
    expect(errorsOf(() => requireComplete('  ', draft))).toEqual(['name', 'rationale', 'implications'])
    expect(errorsOf(() => requireComplete('이름', parseBody(body)))).toBeNull()
  })

  it('이름은 120자 이하다', () => {
    expect(errorsOf(() => requireComplete('가'.repeat(121), parseBody(body)))).toEqual(['name'])
  })

  it('요약은 서술 첫 문단의 평문이며 1000자로 자른다', () => {
    expect(summaryOf('## 제목\n\n**관리형** 서비스를 [먼저](https://x.y) 쓴다.\n\n둘째 문단')).toBe('제목')
    expect(summaryOf('**관리형** 서비스를 [먼저](https://x.y) 쓴다.\n\n둘째 문단')).toBe(
      '관리형 서비스를 먼저 쓴다.',
    )
    expect(summaryOf('가'.repeat(1200))).toHaveLength(1000)
  })

  it('평문 추출은 세 항목의 마크다운 기호를 뺀다', () => {
    expect(plainTextOf(parseBody(body))).toBe(
      '새 시스템은 관리형 서비스를 먼저 검토한다. 운영 부담을 줄인다. 예외는 ADR로 남긴다',
    )
  })

  it('범위와 부문 목록을 오간다', () => {
    expect(scopeDivisions({ kind: 'common' })).toEqual(['COMMON'])
    expect(scopeDivisions({ kind: 'divisions', codes: ['FIN'] })).toEqual(['FIN'])
    expect(scopeFrom(['COMMON'])).toEqual({ kind: 'common' })
    expect(scopeFrom(['FIN', 'AIR'])).toEqual({ kind: 'divisions', codes: ['AIR', 'FIN'] })
  })
})

const v2 = {
  statement: '새 시스템은 클라우드 관리형 서비스를 먼저 쓴다.',
  problem: '직접 운영하는 미들웨어마다 패치·백업 담당이 따로 필요하다.',
  benefits: ['운영 인력 절감'],
  dos: ['관리형 DB를 기본으로 고른다'],
  donts: ['VM에 직접 설치한 Kafka'],
  checks: ['관리형 대안을 검토했는가?'],
  exceptions: { conditions: '규제로 국내 리전이 없을 때', process: 'ADR로 승인' },
  impacts: { organization: '', technology: '표준 이미지 정비', cost: '' },
  scope: { kind: 'common' },
}

describe('원칙 본문 principle@2 (010 data-model PrincipleBodyV2)', () => {
  it('모든 구역을 받고 목록 항목은 앞뒤 공백을 지우며 빈 항목은 버린다', () => {
    const parsed = parseBodyV2({ ...v2, dos: ['  관리형 DB  ', '', '   ', '관리형 큐'] })
    expect(parsed.dos).toEqual(['관리형 DB', '관리형 큐'])
    expect(parsed).toMatchObject({ statement: v2.statement, impacts: v2.impacts })
    expect(parseBodyV2(emptyBodyV2({ kind: 'common' }))).toEqual(emptyBodyV2({ kind: 'common' }))
  })

  it('길이 제한: 원칙 300, 문제 1000, 목록 12개·항목 300, 예외 1000/500, 영향 600', () => {
    expect(parseBodyV2({ ...v2, statement: '가'.repeat(300) }).statement).toHaveLength(300)
    expect(errorsOf(() => parseBodyV2({ ...v2, statement: '가'.repeat(301) }))).toEqual(['statement'])
    expect(errorsOf(() => parseBodyV2({ ...v2, problem: '가'.repeat(1001) }))).toEqual(['problem'])
    expect(
      parseBodyV2({ ...v2, checks: Array.from({ length: 12 }, (_, i) => `질문 ${i}`) }).checks,
    ).toHaveLength(12)
    expect(errorsOf(() => parseBodyV2({ ...v2, checks: Array.from({ length: 13 }, () => '질문') }))).toEqual([
      'checks',
    ])
    expect(errorsOf(() => parseBodyV2({ ...v2, benefits: ['가'.repeat(301)] }))).toEqual(['benefits'])
    expect(
      errorsOf(() => parseBodyV2({ ...v2, exceptions: { conditions: '가'.repeat(1001), process: '' } })),
    ).toEqual(['exceptions'])
    expect(
      errorsOf(() => parseBodyV2({ ...v2, exceptions: { conditions: '', process: '가'.repeat(501) } })),
    ).toEqual(['exceptions'])
    expect(
      errorsOf(() => parseBodyV2({ ...v2, impacts: { ...v2.impacts, cost: '가'.repeat(601) } })),
    ).toEqual(['impacts'])
  })

  it('모르는 칸(이전 형식 칸 포함)과 하위 칸은 거부한다', () => {
    expect(errorsOf(() => parseBodyV2({ ...v2, rationale: '근거' }))).toEqual(['body'])
    expect(errorsOf(() => parseBodyV2({ ...v2, impacts: { ...v2.impacts, schedule: '일정' } }))).toEqual([
      'impacts',
    ])
    expect(errorsOf(() => parseBodyV2({ ...v2, scope: { kind: 'divisions', codes: [] } }))).toEqual(['scope'])
    expect(errorsOf(() => parseBodyV2({ ...v2, dos: undefined }))).toEqual(['dos'])
  })

  it('판 표시로 읽는 방법을 고른다', () => {
    expect(parseAnyBody(PRINCIPLE_SCHEMA, v2).schema).toBe(PRINCIPLE_SCHEMA)
    expect(parseAnyBody(PRINCIPLE_SCHEMA_V1, body).schema).toBe(PRINCIPLE_SCHEMA_V1)
    expect(errorsOf(() => parseAnyBody(PRINCIPLE_SCHEMA, body))).not.toBeNull()
    expect(parseScope(v2)).toEqual({ kind: 'common' })
    expect(parseScope(body)).toEqual(body.scope)
  })

  describe('검토 요청 필수 구역(FR-002)', () => {
    const full = parseBodyV2(v2)
    it('모두 채우면 통과한다', () => {
      expect(errorsOf(() => requireCompleteV2('관리형 우선', full))).toBeNull()
    })
    it.each([
      ['statement', { statement: '   ' }],
      ['problem', { problem: '' }],
      ['benefits', { benefits: [] }],
      ['dos', { dos: [] }],
      ['checks', { checks: [] }],
      ['impacts', { impacts: { organization: ' ', technology: '', cost: '' } }],
    ])('%s가 비면 그 구역 이름으로 막는다', (field, patch) => {
      expect(errorsOf(() => requireCompleteV2('관리형 우선', { ...full, ...patch }))).toEqual([field])
    })
    it('하지 않는다·예외는 선택이고 영향은 하나만 있어도 된다', () => {
      const optional = {
        ...full,
        donts: [],
        exceptions: { conditions: '', process: '' },
        impacts: { organization: '', technology: '', cost: '월 비용 증가' },
      }
      expect(errorsOf(() => requireCompleteV2('관리형 우선', optional))).toBeNull()
    })
    it('빈 초안은 이름과 필수 구역을 모두 알려 준다', () => {
      expect(errorsOf(() => requireCompleteV2(' ', emptyBodyV2({ kind: 'common' })))).toEqual([
        'name',
        'statement',
        'problem',
        'benefits',
        'dos',
        'checks',
        'impacts',
      ])
    })
  })

  describe('@1 → @2 변환(새 버전 초안)', () => {
    it('서술 첫 문단 → 원칙, 근거 → 문제, 시사점 줄 → 이렇게 한다', () => {
      const converted = fromV1(
        parseBody({
          statement: '**관리형** 서비스를 [먼저](https://x.y) 쓴다.\n\n둘째 문단은 버린다',
          rationale: '## 배경\n운영 부담이 크다.',
          implications: '- 첫째\n* 둘째\n\n1. 셋째\n2) 넷째\n• 다섯째\n그냥 줄',
          scope: { kind: 'divisions', codes: ['FIN'] },
        }),
      )
      expect(converted).toEqual({
        ...emptyBodyV2({ kind: 'divisions', codes: ['FIN'] }),
        statement: '관리형 서비스를 먼저 쓴다.',
        problem: expect.stringContaining('운영 부담이 크다.') as string,
        dos: ['첫째', '둘째', '셋째', '넷째', '다섯째', '그냥 줄'],
      })
      expect(converted.problem).not.toContain('##')
    })
    it('원칙 300자, 문제 1000자, 한다 12개·300자로 자른다', () => {
      const converted = fromV1(
        parseBody({
          statement: '가'.repeat(500),
          rationale: '나'.repeat(1500),
          implications: Array.from({ length: 15 }, (_, i) => `- ${String(i)}${'다'.repeat(400)}`).join('\n'),
          scope: { kind: 'common' },
        }),
      )
      expect(converted.statement).toHaveLength(300)
      expect(converted.problem).toHaveLength(1000)
      expect(converted.dos).toHaveLength(12)
      expect(converted.dos.every((d) => d.length === 300)).toBe(true)
      expect(converted.dos[0]?.startsWith('0다')).toBe(true)
      // 변환 결과는 그대로 저장할 수 있는 @2 본문이다
      expect(parseBodyV2(converted)).toEqual(converted)
    })
  })

  it('검색 글·요약은 판마다 모든 구역을 쓴다(FR-008)', () => {
    const text = plainTextOfAny({ schema: PRINCIPLE_SCHEMA, body: parseBodyV2(v2) })
    for (const piece of [
      v2.statement,
      v2.problem,
      '운영 인력 절감',
      '관리형 DB를 기본으로',
      'VM에 직접 설치한 Kafka',
      '관리형 대안을 검토했는가?',
      '국내 리전',
      'ADR로 승인',
      '표준 이미지 정비',
    ])
      expect(text).toContain(piece)
    expect(text).not.toMatch(/\s{2,}/)
    expect(plainTextOfAny({ schema: PRINCIPLE_SCHEMA_V1, body: parseBody(body) })).toBe(
      plainTextOf(parseBody(body)),
    )
    expect(summaryOfAny({ schema: PRINCIPLE_SCHEMA, body: parseBodyV2(v2) })).toBe(v2.statement)
    expect(summaryOfAny({ schema: PRINCIPLE_SCHEMA_V1, body: parseBody(body) })).toBe(
      summaryOf(body.statement),
    )
  })
})

describe('대응 전략(061)', () => {
  const client: PrincipleScope = {
    kind: 'clients',
    ids: ['00000000-0000-4000-8000-000000000001'],
    codes: ['FIN'],
  }
  const response = {
    goal: ' 오픈일 역산 Wave 전환 ',
    strategies: [
      { title: '일정 중심 전환', detail: '오픈일에서 거꾸로 계획' },
      { title: ' ', detail: '' },
    ],
    tasks: [{ title: '분석·설계', detail: '2개월' }],
    risks: [{ risk: '동시 진행 부하', mitigation: 'Wave별 전담팀' }],
  }

  it('없으면 빈 것으로 읽고, 앞뒤 공백을 지우며 빈 행은 버린다', () => {
    const old = parseBodyV2({ ...emptyBodyV2(client) })
    expect(old.response).toBeUndefined()
    expect(hasResponse(responseOf(old))).toBe(false)
    const parsed = parseBodyV2({ ...emptyBodyV2(client), response })
    expect(parsed.response?.goal).toBe('오픈일 역산 Wave 전환')
    expect(parsed.response?.strategies).toEqual([
      { title: '일정 중심 전환', detail: '오픈일에서 거꾸로 계획' },
    ])
  })

  it('상한: 목표 300자, 행 12개, 제목 100자·설명 300자. 모르는 칸은 거부한다', () => {
    const with_ = (r: object) =>
      errorsOf(() => parseBodyV2({ ...emptyBodyV2(client), response: { ...response, ...r } }))
    expect(with_({ goal: 'a'.repeat(301) })).toEqual(['response'])
    expect(with_({ tasks: Array.from({ length: 13 }, () => ({ title: 'a', detail: 'b' })) })).toEqual([
      'response',
    ])
    expect(with_({ risks: [{ risk: 'a'.repeat(101), mitigation: '' }] })).toEqual(['response'])
    expect(with_({ tasks: [{ title: 'a', detail: 'b'.repeat(301) }] })).toEqual(['response'])
    expect(with_({ extra: 1 })).toEqual(['response'])
  })

  it('요구사항 원칙(고객사 범위 + [번호] 이름)만 남기고, 빈 대응 전략은 저장하지 않는다', () => {
    const b = parseBodyV2({ ...emptyBodyV2(client), response })
    expect(fitResponse('[EOS-1] 오픈일정', b).response?.goal).toBe('오픈일 역산 Wave 전환')
    expect(fitResponse('오픈일정', b).response).toBeUndefined()
    expect(
      fitResponse('[EOS-1] 오픈일정', { ...b, scope: { kind: 'divisions', codes: ['FIN'] } }).response,
    ).toBeUndefined()
    expect(
      fitResponse('[EOS-1] 오픈일정', { ...b, response: { goal: '', strategies: [], tasks: [], risks: [] } })
        .response,
    ).toBeUndefined()
  })

  it('검색 글에 대응 전략을 넣는다', () => {
    const b = parseBodyV2({ ...emptyBodyV2(client), statement: '전환한다', response })
    expect(plainTextOfAny({ schema: PRINCIPLE_SCHEMA, body: b })).toContain('Wave별 전담팀')
  })

  it('요구사항 원칙의 검토 요청은 요구사항 문장만 요구한다(062)', () => {
    const b = { ...emptyBodyV2(client), statement: '오픈 일정에 맞춰 전환한다' }
    // 세부 요구사항은 요구사항에 딸린 항목이라 없어도 된다
    expect(errorsOf(() => requireCompleteV2('[REQ-INF-001] 오픈 일정', b))).toBeNull()
    expect(errorsOf(() => requireCompleteV2('[REQ-INF-001] 오픈 일정', { ...b, statement: ' ' }))).toEqual([
      'statement',
    ])
    // 일반 원칙은 그대로 모든 필수 구역
    expect(errorsOf(() => requireCompleteV2('오픈 일정', { ...b, dos: ['분석 2개월'] }))).toEqual([
      'problem',
      'benefits',
      'checks',
      'impacts',
    ])
  })
})
