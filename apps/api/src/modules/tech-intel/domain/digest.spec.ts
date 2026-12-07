import { describe, expect, it } from 'vitest'
import { digestCard, type Finding, findingKey } from './digest.js'

const vuln = (id: string, severity: 'CRITICAL' | 'LOW' | null): Finding => ({
  kind: 'vuln',
  technologyId: 't1',
  technology: 'Spring MVC',
  version: '5.3.0',
  osvId: id,
  cve: `CVE-${id}`,
  severity,
  summary: 'summary <b>',
  systems: [],
})

describe('기술 동향 카드', () => {
  it('열쇠: 취약점은 버전+id, 종료는 주기+상태, 릴리스는 새 버전', () => {
    expect(findingKey(vuln('GHSA-1', 'LOW'))).toBe('5.3.0:GHSA-1')
    expect(
      findingKey({
        kind: 'eol',
        technologyId: 't',
        technology: 'x',
        version: '3.1.0',
        cycle: '3.1',
        eolFrom: null,
        state: 'eol',
        systems: [],
      }),
    ).toBe('3.1:eol')
  })

  it('심각한 취약점이 먼저, 요약은 이스케이프, 없는 묶음은 뺀다', () => {
    const card = digestCard([vuln('A', 'LOW'), vuln('B', 'CRITICAL')], {
      origin: 'https://web',
      today: '2026-12-07',
    })
    const body = card.cardsV2[0]?.card
    expect(body?.header.imageUrl).toBe('https://web/bot/tech-radar.png')
    const sections = body?.sections ?? []
    expect(sections).toHaveLength(2)
    const text = JSON.stringify(sections[0])
    expect(text.indexOf('CVE-B')).toBeLessThan(text.indexOf('CVE-A'))
    expect(text).toContain('summary &lt;b&gt;')
  })

  it('8건이 넘으면 나머지는 "외 N건"', () => {
    const many = Array.from({ length: 11 }, (_, i) => vuln(`V${i}`, 'LOW'))
    const card = digestCard(many, { origin: 'https://web', today: '2026-12-07' })
    expect(JSON.stringify(card)).toContain('외 3건')
  })

  it('실제로 쓰는 시스템은 3개까지 이름, 나머지는 수', () => {
    const card = digestCard(
      [{ ...vuln('A', 'CRITICAL'), systems: ['계정계', '정산 <x>', '포털', '회원'] } as Finding],
      { origin: 'https://web', today: '2026-12-07' },
    )
    const text = JSON.stringify(card.cardsV2[0]?.card.sections[0])
    expect(text).toContain('사용 중: 계정계, 정산 &lt;x&gt;, 포털 외 1')
  })
})
