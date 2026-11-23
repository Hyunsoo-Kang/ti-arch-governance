import { describe, expect, it } from 'vitest'
import { DomainError } from '../errors/domain-error.js'
import { checkTemplate, formatSpec, normalizeSpecs, readTemplate, type SpecField } from './spec-field.js'

const TEMPLATE: SpecField[] = checkTemplate([
  { key: 'vcpu', label: 'vCPU', type: 'number', bound: 'min' },
  { key: 'memory', label: '메모리', type: 'number', unit: 'GB', bound: 'min' },
  { key: 'purchase', label: '구매 방식', type: 'select', options: ['온디맨드', '예약', '스팟'] },
  { key: 'lts', label: 'LTS만 허용', type: 'boolean' },
  { key: 'eol', label: '지원 종료일', type: 'date' },
])

function fieldsOf(fn: () => unknown): string[] {
  try {
    fn()
  } catch (error) {
    if (error instanceof DomainError) return (error.details.errors ?? []).map((e) => e.field)
    throw error
  }
  return []
}

describe('checkTemplate', () => {
  it('형식별로 쓰지 않는 값을 지운다', () => {
    const [text] = checkTemplate([{ key: 'os', label: ' OS ', type: 'text', unit: 'GB', bound: 'min' }])
    expect(text).toEqual({ key: 'os', label: 'OS', type: 'text', unit: null, bound: null, options: [] })
  })

  it('키 중복·보기 없는 선택 칸·칸 수 초과를 막는다', () => {
    expect(
      fieldsOf(() =>
        checkTemplate([
          { key: 'a', label: 'A', type: 'text' },
          { key: 'a', label: 'B', type: 'select', options: [] },
        ]),
      ),
    ).toEqual(['specTemplate.1.key', 'specTemplate.1.options'])
    expect(
      fieldsOf(() =>
        checkTemplate(Array.from({ length: 13 }, (_, i) => ({ key: `k${i}`, label: `${i}`, type: 'text' }))),
      ),
    ).toEqual(['specTemplate'])
  })

  it('깨진 저장값은 빈 틀로 읽는다', () => {
    expect(readTemplate([{ key: 'X!' }])).toEqual([])
    expect(readTemplate(null)).toEqual([])
  })
})

describe('normalizeSpecs', () => {
  it('틀 칸은 이름·단위를 복사하고 빈 값은 버리며 자유 칸을 텍스트로 더한다', () => {
    const specs = normalizeSpecs(
      [
        { key: 'memory', value: ' 16 ' },
        { key: 'vcpu', value: '' },
        { key: null, label: '리전', value: '서울' },
      ],
      TEMPLATE,
      'items.0',
    )
    expect(specs).toEqual([
      { key: 'memory', label: '메모리', type: 'number', unit: 'GB', bound: 'min', value: '16' },
      { key: null, label: '리전', type: 'text', unit: null, bound: null, value: '서울' },
    ])
  })

  it('형식에 맞지 않는 값과 틀에 없는 키·중복 칸을 거부한다', () => {
    expect(
      fieldsOf(() =>
        normalizeSpecs(
          [
            { key: 'vcpu', value: '네 개' },
            { key: 'purchase', value: '월정액' },
            { key: 'lts', value: 'yes' },
            { key: 'eol', value: '2027/01/01' },
            { key: 'nope', value: '1' },
            { key: 'memory', value: '8' },
            { key: 'memory', value: '16' },
            { key: null, label: '', value: '값' },
          ],
          TEMPLATE,
          'items.2',
        ),
      ),
    ).toEqual([
      'items.2.specs.0',
      'items.2.specs.1',
      'items.2.specs.2',
      'items.2.specs.3',
      'items.2.specs.4',
      'items.2.specs.6',
      'items.2.specs.7',
    ])
  })
})

describe('formatSpec', () => {
  it('형식에 맞춰 짧게 보인다', () => {
    expect(formatSpec({ label: '메모리', type: 'number', unit: 'GB', bound: 'min', value: '16' })).toBe(
      '메모리 ≥ 16GB',
    )
    expect(formatSpec({ label: '보존', type: 'number', unit: '일', bound: 'max', value: '30' })).toBe(
      '보존 ≤ 30일',
    )
    expect(formatSpec({ label: 'LTS만 허용', type: 'boolean', unit: null, bound: null, value: 'true' })).toBe(
      'LTS만 허용: 예',
    )
    expect(formatSpec({ label: '배포판', type: 'text', unit: null, bound: null, value: 'Temurin' })).toBe(
      '배포판: Temurin',
    )
  })
})
