import type { Schemas } from '@tig/api-client'
import { describe, expect, it } from 'vitest'
import { baselineCodeOf, signalRefHref } from './project-routes'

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

describe('baselineCodeOf', () => {
  it('reads the baseline code out of a citation', () => {
    expect(baselineCodeOf('BSL-0002@v3 [Java]')).toBe('BSL-0002')
    expect(baselineCodeOf('BSL-0002')).toBe('BSL-0002')
  })
})
