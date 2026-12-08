import type { Schemas } from '@tig/api-client'
import { describe, expect, it } from 'vitest'
import { usageAt } from './radar-chart'

const install = (system: string, level: string | null, flagged = false): Schemas['UsageInstallDto'] => ({
  version: '1',
  system: { id: system, name: system, division: { code: 'FIN', name: '금융' } },
  servers: 1,
  environments: ['prod'],
  baseline: level
    ? {
        level: level as Schemas['BaselineLevel'],
        citation: 'BSL-TA-0001@v1 #1',
        baseline: '공통',
        versionLabel: '',
        sunsetOn: null,
        sunsetPassed: false,
        description: '',
      }
    : null,
  eol: null,
  vulnerabilities: 0,
  violation: level === 'prohibited',
  flagged,
})

describe('usageAt (049 점마다 그 수준의 설치만)', () => {
  const java = {
    technology: { id: 'java', name: 'Java' },
    systems: 3,
    flagged: true,
    installs: [install('a', 'prohibited', true), install('b', 'standard'), install('c', 'standard')],
  }
  it('표준 점은 표준 설치만 세고 경고를 물려받지 않는다', () => {
    expect(usageAt(java, 'standard')).toEqual({ systems: 2, flagged: false })
    expect(usageAt(java, 'prohibited')).toEqual({ systems: 1, flagged: true })
  })
  it('그 수준의 설치가 없으면 속 빈 점', () => {
    expect(usageAt(java, 'assess')).toBeUndefined()
    expect(usageAt(undefined, 'standard')).toBeUndefined()
  })
})
