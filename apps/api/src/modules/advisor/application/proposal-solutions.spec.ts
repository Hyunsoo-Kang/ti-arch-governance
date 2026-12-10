import { describe, expect, it } from 'vitest'
import type { SolutionView, TransitionView } from '../../system-stack/index.js'
import { renderSolutions, transitionLine } from './proposal-solutions.js'

const ok = { verdict: 'ok' as const, blockedBy: [] as string[], checking: [] as string[] }

const solution = (name: string, patch: Partial<SolutionView> = {}): SolutionView => ({
  id: name,
  technology: { id: name, name },
  productVersion: '5.0',
  vendor: null,
  priority: 'high',
  activex: false,
  jdk8: 'yes',
  jdk11: 'yes',
  jdk17: 'yes',
  jdk21: 'checking',
  jdk25: 'no',
  javax: 'yes',
  jakarta: 'yes',
  recommendedVersion: null,
  integrationChange: 'no',
  integrationNote: null,
  licenseBasis: null,
  ipBound: 'yes',
  macBound: 'no',
  hostBound: 'no',
  reissueOnServerChange: 'yes',
  containerSupport: 'no',
  scaleOutBasis: null,
  note: null,
  source: null,
  systems: [{ id: 's', name: '계정계', otherClient: false }],
  active: true,
  version: 0,
  unknownCount: 1,
  updatedAt: '2026-12-10T00:00:00Z',
  ...patch,
})

const transition: TransitionView = {
  solutionCount: 1,
  jdk: [
    { version: '8', ...ok },
    { version: '11', ...ok },
    { version: '17', ...ok },
    { version: '21', verdict: 'unknown', blockedBy: [], checking: ['리포팅 5.0'] },
    { version: '25', verdict: 'blocked', blockedBy: ['리포팅 5.0'], checking: [] },
  ],
  highestJdk: '17',
  boot3: ok,
  boot2: ok,
  container: { verdict: 'blocked', blockedBy: ['리포팅 5.0'], checking: [] },
  reissue: ['리포팅 5.0'],
  reissuePresumed: [],
  integrationChange: [],
  unknownCount: 1,
}

describe('064 제안 초안 <solutions> 블록', () => {
  it('솔루션이 없으면 블록을 넣지 않는다', () => {
    expect(
      renderSolutions({ solutions: [], systems: [{ id: 's', name: '계정계', transition: null }] }).text,
    ).toBe('')
  })

  it('시스템 범위를 가능·미정·불가와 원인으로 한 줄에 쓴다', () => {
    expect(transitionLine('계정계', transition)).toBe(
      '- 계정계: JDK 가능 8·11·17 / 미정 21 / 불가 25 · Spring Boot 3 가능 · Boot 2.x 유지 가능 · 컨테이너 불가(리포팅 5.0) · 서버 교체 시 재발급 필요: 리포팅 5.0 · 확인 중 칸 1',
    )
    expect(transitionLine('채널계', null)).toContain('기록 없음')
  })

  it('솔루션 판정을 한국어로 싣고, 넘치면 뒤(우선순위 낮은) 솔루션부터 뺀다', () => {
    const input = {
      solutions: [solution('리포팅'), solution('암호화', { priority: 'low' })],
      systems: [{ id: 's', name: '계정계', transition }],
    }
    const all = renderSolutions(input)
    expect(all.text).toContain('[우선순위 상] 리포팅 5.0')
    expect(all.text).toContain('JDK 8 예 · 11 예 · 17 예 · 21 확인 중 · 25 아니오')
    expect(all.text).toContain('서버 변경 시 재발급 예 · 컨테이너 지원 아니오')
    expect(all).toMatchObject({ kept: 2, dropped: 0 })
    const one = renderSolutions(input, { chars: all.text.length - 100, systemsChars: 6000 })
    expect(one).toMatchObject({ kept: 1, dropped: 1 })
    expect(one.text).not.toContain('암호화')
  })
})
