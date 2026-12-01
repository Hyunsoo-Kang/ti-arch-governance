import { describe, expect, it } from 'vitest'
import { alignItems, type CmpBody, checkBody, citationRefSchema, CMP_SCHEMA, emptyItem } from './cmp-body.js'

const TECH = '0190a0a0-0000-7000-8000-000000000001'
const body = (over: Partial<CmpBody> = {}): CmpBody => ({
  schema: CMP_SCHEMA,
  technologies: [],
  removedTechnologies: [],
  baselineItems: [],
  nextBaselineNo: 1,
  items: [emptyItem('K-1'), emptyItem('K-2')],
  ...over,
})

describe('평가 본문 cmp@1 (data-model)', () => {
  it('cmp@1.items: K 키 집합은 평가표 항목, B 키 집합은 cmp@1.baselineItems와 같아야 한다', () => {
    expect(() => checkBody(body(), [1, 2])).not.toThrow()
    expect(() => checkBody(body(), [1, 2, 3])).toThrow()
    expect(() => checkBody(body({ items: [emptyItem('K-1'), emptyItem('K-1')] }), [1])).toThrow()
    const baselineItems = [
      {
        no: 1,
        technologyId: TECH,
        citation: 'BSL-TA-0003@v2 #7',
        level: 'prohibited' as const,
        versionLabel: '모든 버전',
        division: 'FIN' as const,
      },
    ]
    expect(() => checkBody(body({ baselineItems }), [1, 2])).toThrow()
    expect(() =>
      checkBody(body({ baselineItems, items: [...body().items, emptyItem('B-1')] }), [1, 2]),
    ).not.toThrow()
  })

  it('alignItems: 있던 키는 유지, 없는 키는 빈 항목, 사라진 키는 버림', () => {
    const answered = { ...emptyItem('K-2'), self: { ...emptyItem('K-2').self, answer: 'met' as const } }
    const aligned = alignItems([answered, emptyItem('K-9')], [1, 2], [2, 1])
    expect(aligned.map((i) => i.key)).toEqual(['K-1', 'K-2', 'B-1', 'B-2'])
    expect(aligned[1]?.self.answer).toBe('met')
  })

  it('링크는 http/https만, 이름·설명 길이 제한', () => {
    const item = emptyItem('K-1')
    const withLink = (url: string, name = '설계서') =>
      body({ items: [{ ...item, self: { ...item.self, links: [{ name, url }] } }] })
    expect(() => checkBody(withLink('https://wiki.example.com/a'), [1])).not.toThrow()
    expect(() => checkBody(withLink('ftp://x/a'), [1])).toThrow()
    expect(() => checkBody(withLink('https://x/a', 'x'.repeat(81)), [1])).toThrow()
    expect(() =>
      checkBody(body({ items: [{ ...item, self: { ...item.self, note: 'x'.repeat(2001) } }] }), [1]),
    ).toThrow()
  })

  it('인용은 항목 부분마다 5개까지, ADR은 버전만, 리뷰는 C-n·F-n도 된다', () => {
    const ref = { code: 'REV-0001', versionNo: 2, target: 'checklist', no: 3 }
    expect(citationRefSchema.safeParse(ref).success).toBe(true)
    expect(citationRefSchema.safeParse({ ...ref, target: 'version' }).success).toBe(false)
    expect(citationRefSchema.safeParse({ code: 'ADR-0004', versionNo: 1, target: 'version' }).success).toBe(
      true,
    )
    expect(
      citationRefSchema.safeParse({ code: 'ADR-0004', versionNo: 1, target: 'finding', no: 1 }).success,
    ).toBe(false)
    const item = emptyItem('K-1')
    const six = Array.from({ length: 6 }, (_, i) => ({ ...ref, no: i + 1 }))
    expect(() =>
      checkBody(body({ items: [{ ...item, judgment: { ...item.judgment, citations: six as never } }] }), [1]),
    ).toThrow()
  })

  it('예외 모양: ADR 인용 또는 자체 예외(사유 10자 이상·만료일)', () => {
    const item = emptyItem('K-1')
    const withException = (exception: unknown) => body({ items: [{ ...item, exception } as never] })
    expect(() => checkBody(withException({ kind: 'adr', adr: 'ADR-0004@v1' }), [1])).not.toThrow()
    expect(() =>
      checkBody(
        withException({ kind: 'own', reason: '레거시 연계 일정상 유예', expiresOn: '2027-06-30' }),
        [1],
      ),
    ).not.toThrow()
    expect(() =>
      checkBody(withException({ kind: 'own', reason: '짧음', expiresOn: '2027-06-30' }), [1]),
    ).toThrow()
    expect(() => checkBody(withException({ kind: 'adr', adr: 'ADR-0004' }), [1])).toThrow()
  })

  it('cmp@1.technologies는 60개까지, 같은 기술은 한 번, cmp@1.removedTechnologies 사유 5자 이상', () => {
    const tech = (n: number) => ({
      technologyId: `0190a0a0-0000-7000-8000-${String(n).padStart(12, '0')}`,
      source: 'manual' as const,
    })
    expect(() =>
      checkBody(body({ technologies: Array.from({ length: 61 }, (_, i) => tech(i)) }), [1, 2]),
    ).toThrow()
    expect(() => checkBody(body({ technologies: [tech(1), tech(1)] }), [1, 2])).toThrow()
    expect(() =>
      checkBody(body({ removedTechnologies: [{ technologyId: TECH, reason: '안씀' }] }), [1, 2]),
    ).toThrow()
  })
})
