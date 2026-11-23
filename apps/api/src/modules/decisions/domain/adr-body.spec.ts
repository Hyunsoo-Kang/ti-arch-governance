import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { checkLines, checkOption, checkReason, checkTitle, parseBody, summaryOf } from './adr-body.js'
import { body } from './test-body.js'

const fields = (fn: () => unknown) => {
  try {
    fn()
  } catch (error) {
    if (error instanceof DomainError) return (error.details.errors ?? []).map((e) => e.field)
    throw error
  }
  return []
}

describe('ADR 본문 adr@1 (data-model)', () => {
  it('저장된 본문을 읽고, 적용 범위 부문을 정렬·중복 제거한다', () => {
    const parsed = parseBody({ ...body(), scope: { kind: 'divisions', codes: ['FIN', 'AIR', 'FIN'] } })
    expect(parsed.scope).toEqual({ kind: 'divisions', codes: ['AIR', 'FIN'] })
    expect(() => parseBody({ ...body(), extra: 1 })).toThrow(DomainError)
  })

  it('004 이전 본문(범위 없음, 문자열 결정)은 전사 공통 + 대안 1개 결정으로 옮겨 읽는다', () => {
    const parsed = parseBody({ context: '시험', decision: '관리형 Kafka' })
    expect(parsed.scope).toEqual({ kind: 'common' })
    expect(parsed.context).toBe('시험')
    expect(parsed.options.map((o) => [o.no, o.name])).toEqual([[1, '관리형 Kafka']])
    expect(parsed.decision).toEqual({ optionNo: 1, rationale: '' })
    expect(parseBody({}).options).toEqual([])
  })

  it('대안 개수(최대 10)·대안 이름 길이(1~120)·설명(5,000자)·장단점(20개, 각 500자)을 지킨다', () => {
    expect(() =>
      parseBody({
        ...body(),
        options: Array.from({ length: 11 }, (_, i) => ({
          no: i + 1,
          name: `대안${i}`,
          description: '',
          pros: [],
          cons: [],
        })),
      }),
    ).toThrow()
    expect(fields(() => checkOption({ name: '  ' }, 0))).toEqual(['options.0.name'])
    expect(fields(() => checkOption({ name: '가'.repeat(121) }, 1))).toEqual(['options.1.name'])
    expect(fields(() => checkOption({ name: 'A', description: '가'.repeat(5001) }, 0))).toEqual([
      'options.0.description',
    ])
    expect(
      fields(() => checkOption({ name: 'A', pros: Array.from({ length: 21 }, () => '장점') }, 0)),
    ).toEqual(['options.0.pros'])
    expect(checkOption({ name: ' A  B ', pros: [' 빠름 ', '', '  '] }, 0)).toMatchObject({
      name: 'A B',
      pros: ['빠름'],
    })
  })

  it('목록 한 줄은 500자 이하, 제목은 120자 이하, 예외 사유는 10~2,000자다', () => {
    expect(fields(() => checkLines(['가'.repeat(501)], 'drivers'))).toEqual(['drivers.0'])
    expect(fields(() => checkTitle('가'.repeat(121)))).toEqual(['title'])
    expect(fields(() => checkReason('짧음'))).toEqual(['exceptionReason'])
    expect(checkReason('  업무 특성상 상용 DB가 필요함  ')).toBe('업무 특성상 상용 DB가 필요함')
  })

  it('요약은 결정 대안 이름과 이유 첫 문단이다', () => {
    expect(summaryOf(body({ decision: { optionNo: 2, rationale: '**처리량**이 크다\n\n둘째 문단' } }))).toBe(
      '이벤트 스트리밍 — 처리량이 크다',
    )
  })
})
