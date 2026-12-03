import { describe, expect, it } from 'vitest'
import { summarize, timelineUrl, topRefs, type TimelineEvent } from './timeline-model'

const event = (at: string, kind: TimelineEvent['kind'], code: string): TimelineEvent => ({
  at,
  kind,
  code,
  title: code,
  versionNo: 1,
  by: null,
})

describe('timelineUrl', () => {
  it('대상 종류에 맞는 매개변수를 싣는다', () => {
    expect(timelineUrl(null)).toBe('/adrs/timeline')
    expect(timelineUrl({ kind: 'system', id: 's1', name: '결제' })).toBe(
      `/adrs/timeline?systemId=s1&systemName=${encodeURIComponent('결제')}`,
    )
  })
})

describe('summarize', () => {
  it('사건 수와 기간을 센다', () => {
    const s = summarize([
      event('2026-01-01T01:00:00Z', 'approved', 'ADR-1'),
      event('2026-02-01T01:00:00Z', 'superseded', 'ADR-1'),
    ])
    expect(s).toMatchObject({ adrs: 1, approved: 1, superseded: 1, deprecated: 0 })
    expect(s.range).toBe('2026-01-01 – 2026-02-01')
  })
})

describe('topRefs', () => {
  it('많이 나온 순, 같으면 이름순으로 자른다', () => {
    const a = { id: 'a', name: 'A' }
    const b = { id: 'b', name: 'B' }
    expect(topRefs([[b], [a, b], [a]], 1)).toEqual([{ id: 'a', name: 'A', count: 2 }])
  })
})
