import { describe, expect, it } from 'vitest'
import type { BaselineConformance } from '../../baselines/index.js'
import type { TechnologyService } from '../../taxonomy/index.js'
import { judgeTechnologies } from './tech-verdict.js'

const catalog: Record<string, { id: string; name: string }> = {
  java: { id: 'java', name: 'Java' },
  oracle: { id: 'ora', name: 'Oracle Database' },
  'oracle database': { id: 'ora', name: 'Oracle Database' },
  'windows server 2019': { id: 'win', name: 'Windows Server 2019' },
}

/** Java: 8 이하 금지 · 17 이상 표준(범위 항목), Windows Server 2019: 모든 버전 허용 */
const deps = {
  technologies: {
    matchNames: (names: readonly string[]) =>
      Promise.resolve(
        new Map(
          names.flatMap((n) => {
            const hit = catalog[n.toLowerCase()]
            return hit ? [[n, hit] as const] : []
          }),
        ),
      ),
  } as unknown as TechnologyService,
  baselines: {
    levels: () =>
      Promise.resolve(
        new Map([
          [
            'java',
            {
              level: 'standard',
              citation: 'BSL-1@v1 #5',
              sunsetOn: null,
              sunsetPassed: false,
              versionLabel: '17 이상',
              ranged: true,
            },
          ],
          [
            'win',
            {
              level: 'allowed',
              citation: 'BSL-1@v1 #9',
              sunsetOn: null,
              sunsetPassed: false,
              versionLabel: '모든 버전',
              ranged: false,
            },
          ],
        ]),
      ),
    levelsAt: ({ pairs }: { pairs: { technologyId: string; version: string }[] }) =>
      Promise.resolve(
        new Map(
          pairs.flatMap((p): [string, Record<string, unknown>][] => {
            const major = Number.parseInt(p.version, 10)
            if (p.technologyId === 'java' && major <= 8)
              return [
                [
                  `java@${p.version}`,
                  {
                    level: 'prohibited',
                    citation: 'BSL-1@v1 #6',
                    sunsetOn: null,
                    sunsetPassed: false,
                    versionLabel: '8 이하',
                  },
                ],
              ]
            if (p.technologyId === 'ora' && major <= 12)
              return [
                [
                  `ora@${p.version}`,
                  {
                    level: 'prohibited',
                    citation: 'BSL-1@v1 #4',
                    sunsetOn: null,
                    sunsetPassed: false,
                    versionLabel: '12 이하',
                  },
                ],
              ]
            return []
          }),
        ),
      ),
  } as unknown as BaselineConformance,
}

describe('judgeTechnologies (047 버전별 기술 판정)', () => {
  it('이름 끝 버전이나 따로 준 버전을 덮는 항목으로 판정한다', async () => {
    const [java8, ora, java11] = await judgeTechnologies(deps, 'FIN', [
      { name: 'Java', version: '8' },
      { name: 'Oracle Database 11g' },
      { name: 'Java 11' },
    ])
    expect(java8).toMatchObject({ version: '8', verdict: 'forbidden', entry: { versionLabel: '8 이하' } })
    expect(ora).toMatchObject({ tech: { id: 'ora' }, version: '11g', verdict: 'forbidden' })
    // 11을 덮는 항목이 없다 — "Java" 첫 항목(17 이상 표준)으로 판정하지 않는다
    expect(java11).toMatchObject({ version: '11', verdict: 'unknown', entry: undefined })
  })

  it('버전 없이 물으면 버전 범위 항목은 불확실로 표시한다', async () => {
    const [java] = await judgeTechnologies(deps, 'FIN', [{ name: 'Java' }])
    expect(java).toMatchObject({ version: null, verdict: 'standard', versionUnclear: true })
  })

  it('카탈로그 이름에 숫자가 든 기술은 버전을 떼지 않는다', async () => {
    const [win] = await judgeTechnologies(deps, 'FIN', [{ name: 'Windows Server 2019' }])
    expect(win).toMatchObject({
      tech: { id: 'win' },
      version: null,
      verdict: 'allowed',
      versionUnclear: false,
    })
  })
})
