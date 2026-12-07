import { describe, expect, it } from 'vitest'
import { contextFromPath } from './context-from-path'

const at = (path: string, query = '') => contextFromPath(path, new URLSearchParams(query))

describe('contextFromPath (R4)', () => {
  it('ADR은 ?v=로 버전을 고른다', () => {
    expect(at('/adrs/ADR-0004')).toEqual({ kind: 'artifact', ref: 'ADR-0004' })
    expect(at('/adrs/ADR-0004', 'v=3')).toEqual({ kind: 'artifact', ref: 'ADR-0004@v3' })
    expect(at('/adrs/ADR-0004', 'v=abc')).toEqual({ kind: 'artifact', ref: 'ADR-0004' })
  })

  it('원칙·기준선·리뷰·컴플라이언스는 /v/n으로 버전을 고른다', () => {
    expect(at('/principles/PRN-0012')).toEqual({ kind: 'artifact', ref: 'PRN-0012' })
    expect(at('/baselines/BSL-TA-0003/v/2')).toEqual({ kind: 'artifact', ref: 'BSL-TA-0003@v2' })
    expect(at('/reviews/REV-0001/v/5')).toEqual({ kind: 'artifact', ref: 'REV-0001@v5' })
    expect(at('/compliance/CMP-0031/v/1')).toEqual({ kind: 'artifact', ref: 'CMP-0031@v1' })
    expect(at('/baselines/BSL-TA-0003/v/0')).toBeNull()
  })

  it('편집·비교·판정 화면은 버전 없이 같은 산출물', () => {
    expect(at('/adrs/ADR-0004/edit', 'v=2')).toEqual({ kind: 'artifact', ref: 'ADR-0004' })
    expect(at('/adrs/ADR-0004/graph')).toEqual({ kind: 'artifact', ref: 'ADR-0004' })
    expect(at('/reviews/REV-0012/compare')).toEqual({ kind: 'artifact', ref: 'REV-0012' })
    expect(at('/compliance/CMP-0002/judge')).toEqual({ kind: 'artifact', ref: 'CMP-0002' })
    expect(at('/compliance/CMP-0002/self-check')).toEqual({ kind: 'artifact', ref: 'CMP-0002' })
  })

  it('경로 종류와 코드 접두사가 어긋나면 맥락 없음', () => {
    expect(at('/adrs/PRN-0012')).toBeNull()
    expect(at('/baselines/ADR-0004/v/1')).toBeNull()
    expect(at('/adrs/new')).toBeNull()
    expect(at('/principles/catalog')).toBeNull()
    expect(at('/baselines/radar')).toBeNull()
  })

  it('프로젝트·시스템', () => {
    expect(at('/projects/abc-123')).toEqual({ kind: 'project', ref: 'abc-123' })
    expect(at('/systems/sys-9')).toEqual({ kind: 'system', ref: 'sys-9' })
    expect(at('/systems/sys-9/compliance')).toEqual({ kind: 'system', ref: 'sys-9' })
  })

  it('URI 조각을 풀어서 쓴다', () => {
    expect(at('/projects/%ED%94%84%EB%A1%9C')).toEqual({ kind: 'project', ref: '프로' })
    expect(at('/projects/%E0%A4%A')).toBeNull()
  })

  it('그 밖의 경로는 맥락 없음', () => {
    expect(at('/')).toBeNull()
    expect(at('/compliance/campaigns/42')).toBeNull()
    expect(at('/compliance/assessments')).toBeNull()
    expect(at('/admin/compliance-templates')).toBeNull()
    expect(at('/advisor')).toBeNull()
    expect(at('/advisor/new')).toBeNull()
    expect(at('/advisor/01a25094-4e47-756c-9316-6e272cd35fa0')).toEqual({
      kind: 'advice',
      ref: '01a25094-4e47-756c-9316-6e272cd35fa0',
    })
  })
})
