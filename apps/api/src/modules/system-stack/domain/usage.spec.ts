import { describe, expect, it } from 'vitest'
import { groupUsage, type InstallRow } from './usage.js'

const fin = { code: 'FIN', name: '금융' }
const row = (patch: Partial<InstallRow> & Pick<InstallRow, 'version'>): InstallRow => ({
  technology: { id: 't-ora', name: 'Oracle Database' },
  system: { id: 's-1', name: '여신', division: fin },
  servers: 1,
  environment: 'prod',
  ...patch,
})

describe('groupUsage (049 기술별 사용 현황)', () => {
  it('같은 시스템·같은 버전은 한 설치로 묶고 대수와 환경을 모은다', () => {
    const [ora] = groupUsage([
      row({ version: '19.21', servers: 2 }),
      row({ version: '19.21', servers: 1, environment: 'dev' }),
      row({ version: '19.21', servers: 1, environment: 'stage' }),
    ])
    expect(ora?.installs).toEqual([
      {
        technologyId: 't-ora',
        version: '19.21',
        system: { id: 's-1', name: '여신', division: fin },
        servers: 4,
        environments: ['prod', 'stage', 'dev'],
      },
    ])
    expect(ora?.systems).toBe(1)
  })

  it('시스템 수는 버전이 달라도 한 번 — 설치는 시스템 이름·버전 순', () => {
    const [ora] = groupUsage([
      row({ version: '19.21' }),
      row({ version: '11.2' }),
      row({ version: '12.2', system: { id: 's-2', name: '수신', division: fin } }),
    ])
    expect(ora?.systems).toBe(2)
    expect(ora?.installs.map((i) => `${i.system.name} ${i.version}`)).toEqual([
      '수신 12.2',
      '여신 11.2',
      '여신 19.21',
    ])
  })
})
