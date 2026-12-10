import { describe, expect, it } from 'vitest'
import {
  type Answer,
  containerVerdict,
  highestJdk,
  type SolutionFacts,
  systemTransition,
  unknownCountOf,
} from './solution.js'

const all = (answer: Answer) => ({
  jdk: { '8': answer, '11': answer, '17': answer, '21': answer, '25': answer },
  javax: answer,
  jakarta: answer,
  integrationChange: answer,
  ipBound: answer,
  macBound: answer,
  hostBound: answer,
  reissueOnServerChange: answer,
  containerSupport: answer,
})

const solution = (name: string, patch: Partial<SolutionFacts> = {}): SolutionFacts => ({
  id: name,
  name,
  ...all('yes'),
  ipBound: 'no',
  macBound: 'no',
  hostBound: 'no',
  reissueOnServerChange: 'no',
  integrationChange: 'no',
  ...patch,
})

describe('064 시스템별 전환 가능 범위', () => {
  it('솔루션이 없으면 판정하지 않는다(가능으로 보지 않는다)', () => {
    expect(systemTransition([])).toBeNull()
  })

  it('JDK는 모든 솔루션이 예인 버전만 가능, 아니오가 있으면 불가, 확인 중이면 미정', () => {
    const t = systemTransition([
      solution('A'),
      solution('B', { jdk: { '8': 'yes', '11': 'yes', '17': 'yes', '21': 'checking', '25': 'no' } }),
    ])
    expect(t?.jdk['17']).toEqual({ verdict: 'ok', blockedBy: [], checking: [] })
    expect(t?.jdk['21']).toEqual({ verdict: 'unknown', blockedBy: [], checking: ['B'] })
    expect(t?.jdk['25']).toEqual({ verdict: 'blocked', blockedBy: ['B'], checking: [] })
    expect(t && highestJdk(t)).toBe('17')
  })

  it('Boot 3은 jakarta뿐 아니라 JDK 17 이상도 가능해야 한다', () => {
    const jdk11Only = { '8': 'yes', '11': 'yes', '17': 'no', '21': 'no', '25': 'no' } as const
    const t = systemTransition([solution('A', { jdk: jdk11Only })])
    expect(t?.boot3).toEqual({ verdict: 'blocked', blockedBy: ['A'], checking: [] })

    const noJakarta = systemTransition([solution('A'), solution('B', { jakarta: 'no' })])
    expect(noJakarta?.boot3).toMatchObject({ verdict: 'blocked', blockedBy: ['B'] })

    const jdkChecking = { '8': 'yes', '11': 'yes', '17': 'checking', '21': 'no', '25': 'no' } as const
    expect(systemTransition([solution('A', { jdk: jdkChecking })])?.boot3).toEqual({
      verdict: 'unknown',
      blockedBy: [],
      checking: ['A'],
    })
    expect(systemTransition([solution('A')])?.boot3.verdict).toBe('ok')
  })

  it('Boot 2.x 유지는 javax로 판정한다', () => {
    expect(systemTransition([solution('A', { javax: 'no' })])?.boot2.verdict).toBe('blocked')
  })

  it.each([
    ['yes', ['yes', 'yes', 'yes'], 'ok'],
    ['no', ['yes', 'no', 'no'], 'blocked'],
    ['no', ['no', 'no', 'no'], 'ok'],
    ['no', ['no', 'checking', 'no'], 'unknown'],
    ['checking', ['no', 'no', 'no'], 'ok'],
    ['checking', ['yes', 'no', 'no'], 'unknown'],
    ['checking', ['checking', 'no', 'no'], 'unknown'],
  ] as const)('컨테이너 지원 %s, 종속 %j → %s', (support, [ip, mac, host], expected) => {
    expect(
      containerVerdict({
        ...all('yes'),
        containerSupport: support,
        ipBound: ip,
        macBound: mac,
        hostBound: host,
      }),
    ).toBe(expected)
  })

  it('재발급은 재발급 칸을 먼저 보고, 확인 중일 때만 종속으로 추정한다', () => {
    const t = systemTransition([
      solution('필요', { reissueOnServerChange: 'yes' }),
      solution('불필요인데 종속', { reissueOnServerChange: 'no', ipBound: 'yes' }),
      solution('추정', { reissueOnServerChange: 'checking', hostBound: 'yes' }),
      solution('모름', { reissueOnServerChange: 'checking' }),
    ])
    expect(t?.reissue).toEqual(['필요'])
    expect(t?.reissuePresumed).toEqual(['추정'])
  })

  it('연동 변경 목록과 확인 중 칸 수를 센다', () => {
    const t = systemTransition([
      solution('A', { integrationChange: 'yes' }),
      { ...solution('B'), ...all('checking') },
    ])
    expect(t?.integrationChange).toEqual(['A'])
    expect(unknownCountOf(all('checking'))).toBe(13)
    expect(t?.unknownCount).toBe(13)
  })
})
