import { describe, expect, it } from 'vitest'
import { checkSupersedes, isSuperseded, type SupersedeTarget } from './supersede.js'

const ok = (code: string): SupersedeTarget => ({ code, approved: true, superseded: false })
// ADR-0003이 ADR-0002를, ADR-0002가 ADR-0001을 대체했다
const chain: Record<string, string[]> = { 'ADR-0003': ['ADR-0002'], 'ADR-0002': ['ADR-0001'] }
const by = (code: string) => chain[code] ?? []
const message = (fn: () => void) => {
  try {
    fn()
  } catch (error) {
    return (error as Error).message
  }
  return null
}

describe('대체할 ADR (004 FR-016, research D7)', () => {
  it('승인되고 아직 대체되지 않은 다른 ADR은 대체할 수 있다', () => {
    expect(message(() => checkSupersedes('ADR-0009', [ok('ADR-0003')], by))).toBeNull()
  })

  it('자기 자신·미승인·이미 대체됨·5개 초과를 막는다', () => {
    expect(message(() => checkSupersedes('ADR-0009', [ok('ADR-0009')], by))).not.toBeNull()
    expect(
      message(() => checkSupersedes('ADR-0009', [{ ...ok('ADR-0004'), approved: false }], by)),
    ).not.toBeNull()
    expect(
      message(() => checkSupersedes('ADR-0009', [{ ...ok('ADR-0002'), superseded: true }], by)),
    ).not.toBeNull()
    expect(
      message(() =>
        checkSupersedes(
          'ADR-0009',
          ['1', '2', '3', '4', '5', '6'].map((n) => ok(`ADR-000${n}`)),
          by,
        ),
      ),
    ).not.toBeNull()
  })

  it('대체 사슬에서 자기 뒤에 있는 ADR을 고르면 순환으로 막는다', () => {
    // ADR-0001(개정 중)이 ADR-0003을 대체하려 하면 0003 → 0002 → 0001로 순환
    expect(message(() => checkSupersedes('ADR-0001', [ok('ADR-0003')], by))).toContain('순환')
  })
})

describe('isSuperseded — 대체 여부는 adr.superseded_by_artifact_id 한 곳에서 읽는다', () => {
  it('대체한 ADR이 있으면 true, 없거나 행이 없으면 false', () => {
    expect(isSuperseded({ supersededByArtifactId: 'x' })).toBe(true)
    expect(isSuperseded({ supersededByArtifactId: null })).toBe(false)
    expect(isSuperseded(undefined)).toBe(false)
  })
})
