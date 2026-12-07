import { describe, expect, it } from 'vitest'
import {
  cycleOf,
  eolState,
  latestRelease,
  matchEolProduct,
  pickOsvPackage,
  type ReleaseCycle,
  severityOf,
} from './intel.js'

const cycle = (name: string, extra: Partial<ReleaseCycle> = {}): ReleaseCycle => ({
  name,
  releaseDate: null,
  eolFrom: null,
  isEol: false,
  isLts: false,
  latest: null,
  ...extra,
})

describe('endoflife.date 제품 연결', () => {
  const products = [
    { name: 'spring-boot', label: 'Spring Boot', aliases: [] },
    { name: 'nodejs', label: 'Node.js', aliases: ['node'] },
    { name: 'postgresql', label: 'PostgreSQL', aliases: ['postgres'] },
  ]
  it('표시 이름이 같으면(공백·점·하이픈 무시) 연결한다', () => {
    expect(matchEolProduct({ name: 'Spring Boot', aliases: [] }, products)).toBe('spring-boot')
    expect(matchEolProduct({ name: 'NodeJS', aliases: [] }, products)).toBe('nodejs')
  })
  it('별칭으로도 연결한다', () => {
    expect(matchEolProduct({ name: '포스트그레스', aliases: ['Postgres'] }, products)).toBe('postgresql')
  })
  it('비슷하기만 하면 연결하지 않는다', () => {
    expect(matchEolProduct({ name: 'Spring', aliases: [] }, products)).toBeNull()
  })
})

describe('OSV 패키지 고르기', () => {
  it('OSV가 아는 생태계의 첫 purl, 버전은 뗀다', () => {
    expect(
      pickOsvPackage([
        { type: 'repology', id: 'react' },
        { type: 'purl', id: 'pkg:github/facebook/react' },
        { type: 'purl', id: 'pkg:npm/react@19.0.0' },
      ]),
    ).toBe('pkg:npm/react')
  })
  it('도커·일반 purl만 있으면 없음', () => {
    expect(pickOsvPackage([{ type: 'purl', id: 'pkg:docker/library/node' }])).toBeNull()
  })
})

describe('버전이 속한 주기', () => {
  const cycles = [cycle('3'), cycle('3.2'), cycle('3.1'), cycle('17')]
  it('가장 긴 앞부분 일치', () => {
    expect(cycleOf('3.2.5', cycles)?.name).toBe('3.2')
    expect(cycleOf('17.0.2', cycles)?.name).toBe('17')
    expect(cycleOf('3.4', cycles)?.name).toBe('3')
  })
  it('3.10은 3.1 주기가 아니다', () => {
    expect(cycleOf('3.10.0', [cycle('3.1')])).toBeNull()
  })
})

describe('지원 종료 상태', () => {
  it('지난 날짜·isEol이면 종료', () => {
    expect(eolState(cycle('1', { eolFrom: '2026-01-01' }), '2026-12-07')).toBe('eol')
    expect(eolState(cycle('1', { isEol: true }), '2026-12-07')).toBe('eol')
  })
  it('90일 안이면 임박, 날짜 없으면 지원 중, 주기 모르면 모름', () => {
    expect(eolState(cycle('1', { eolFrom: '2027-02-01' }), '2026-12-07')).toBe('soon')
    expect(eolState(cycle('1', { eolFrom: '2027-12-31' }), '2026-12-07')).toBe('supported')
    expect(eolState(cycle('1'), '2026-12-07')).toBe('supported')
    expect(eolState(null, '2026-12-07')).toBe('unknown')
  })
})

describe('최신 릴리스·심각도', () => {
  it('날짜가 가장 늦은 latest', () => {
    expect(
      latestRelease([
        cycle('4.1', { latest: { name: '4.1.3', date: '2026-11-19' } }),
        cycle('4.2', { latest: { name: '4.2.0', date: '2026-11-20' } }),
      ])?.name,
    ).toBe('4.2.0')
  })
  it('MEDIUM은 MODERATE로, 모르는 값은 null', () => {
    expect(severityOf('medium')).toBe('MODERATE')
    expect(severityOf('HIGH')).toBe('HIGH')
    expect(severityOf('weird')).toBeNull()
  })
})
