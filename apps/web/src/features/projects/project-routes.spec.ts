import type { Schemas } from '@tig/api-client'
import { describe, expect, it } from 'vitest'
import { projectRoutes, signalRefHref } from './project-routes'

const project = { division: 'FIN', code: 'NGB' } as const
const signal = (key: Schemas['ProjectSignalKey']): Schemas['HealthSignalDto'] => ({
  key,
  level: 'risk',
  count: 1,
  refs: [],
})

describe('signalRefHref', () => {
  it('points each signal at its evidence', () => {
    expect(signalRefHref(signal('gate_overdue'), '설계')).toBe('#gates-title')
    expect(signalRefHref(signal('sunset_soon'), 'Java 8')).toBe('#tech-title')
    expect(signalRefHref(signal('adr_needs_review'), 'ADR-0004')).toBe('/adrs/ADR-0004')
    expect(signalRefHref(signal('action_overdue'), 'CMP-0003 #2')).toBe('/compliance/CMP-0003')
    expect(signalRefHref(signal('finding_overdue'), 'REV-0001 #4')).toBe('/reviews/REV-0001')
    expect(signalRefHref(signal('period_overrun'), '')).toBeNull()
  })
})

describe('projectRoutes', () => {
  it('carries the project key into create links', () => {
    expect(projectRoutes.decisions(project)).toBe('/adrs?project=FIN%2FNGB&includeRetired=true')
    expect(projectRoutes.newReview(project, { id: 's1', name: '정산' })).toBe(
      `/reviews/new?project=FIN%2FNGB&systemId=s1&systemName=${encodeURIComponent('정산')}`,
    )
    expect(projectRoutes.newReview(project)).toBe('/reviews/new?project=FIN%2FNGB')
    expect(projectRoutes.baselineOfCitation('BSL-0002@v3 [Java]')).toBe('/baselines/BSL-0002')
  })
})
