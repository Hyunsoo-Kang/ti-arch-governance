import { describe, expect, it } from 'vitest'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import type { StackComponentView, SystemStackService, SystemStackView } from '../../system-stack/index.js'
import type { ProjectService } from '../../taxonomy/index.js'
import { CurrentStateReader } from './current-state.js'

const component = (
  name: string,
  version: string,
  patch: Partial<StackComponentView> = {},
): StackComponentView => ({
  id: `${name}-${version}`,
  technology: { id: name, name, category: '기타' },
  version,
  note: null,
  intel: null,
  baseline: null,
  violation: false,
  flagged: false,
  ...patch,
})

const eol = {
  eolProduct: 'rhel',
  osvPackage: null,
  pinned: false,
  latestVersion: '10.3',
  latestReleasedOn: null,
  checkedAt: null,
  error: null,
  cycle: { name: '7', eolFrom: '2024-06-30', state: 'eol' as const },
  vulnerabilities: {
    total: 0,
    bySeverity: { CRITICAL: 0, HIGH: 0, MODERATE: 0, LOW: 0, UNKNOWN: 0 },
    top: [],
  },
}

const oracle = component('Oracle', '11.2.0.4', {
  violation: true,
  flagged: true,
  baseline: {
    level: 'prohibited',
    citation: 'BSL-TA-0001@v1 #4',
    baseline: '공통 기준선',
    versionLabel: '12 이하',
    sunsetOn: null,
    sunsetPassed: false,
    description: '19c 이상으로',
  },
})
const rhel = component('RHEL', '7.9', { intel: eol, flagged: true })

const stack: SystemStackView = {
  system: { id: 's1', name: '포인트 정산', division: { code: 'FIN', name: '금융' }, clientId: null },
  transition: null,
  version: 1,
  updatedAt: null,
  canEdit: false,
  servers: [
    {
      id: 'a',
      role: 'was',
      environment: 'prod',
      name: 'AP',
      count: 2,
      cpuCores: null,
      memoryGb: null,
      components: [rhel, component('Java', '17')],
    },
    {
      id: 'b',
      role: 'db',
      environment: 'prod',
      name: 'DB',
      count: 1,
      cpuCores: null,
      memoryGb: null,
      components: [rhel, oracle],
    },
  ],
}

const reader = (stacks: Record<string, SystemStackView>) =>
  new CurrentStateReader(
    {
      get: (_: Subject, id: string) =>
        stacks[id] ? Promise.resolve(stacks[id]) : Promise.reject(new DomainError('not-found', '없음')),
    } as unknown as SystemStackService,
    {
      systemIdsOf: (projectId: string) => Promise.resolve(projectId === 'p1' ? ['s1'] : []),
    } as unknown as ProjectService,
  )

const actor = {} as Subject

describe('CurrentStateReader (047 현행 위험)', () => {
  it('금지 버전은 기준선 인용으로, 지원 종료는 공개 정보 사실로 — 급한 순, 같은 버전은 한 번만', async () => {
    const out = await reader({ s1: stack }).read(actor, ['s1'])
    expect(out.claims.map((c) => c.statement)).toEqual([
      '포인트 정산의 Oracle 11.2.0.4은(는) 부문 기준선에서 금지입니다.',
      '포인트 정산의 RHEL 7.9은(는) 지원이 끝났습니다.',
    ])
    expect(out.claims[0]).toMatchObject({ basis: 'baseline', citations: [{ ref: 'BSL-TA-0001@v1 #4' }] })
    expect(out.claims[1]?.facts).toEqual(['7 지원 종료 2024-06-30 (endoflife.date)', '최신 버전 10.3'])
    expect(out.seen).toEqual(['BSL-TA-0001@v1'])
    expect(out.part?.type === 'text' ? out.part.text : '').toContain('db/prod DB ×1: RHEL 7.9')
  })

  it('프로젝트를 고르면 그 프로젝트의 시스템을 따로 고르지 않아도 읽는다', async () => {
    const out = await reader({ s1: stack }).read(actor, [], 'p1')
    expect(out.claims).toHaveLength(2)
  })

  it('고른 시스템이 없거나 그사이 볼 수 없게 되면 블록도 주장도 없다', async () => {
    expect(await reader({}).read(actor, ['gone'])).toEqual({ part: null, claims: [], seen: [] })
  })
})
