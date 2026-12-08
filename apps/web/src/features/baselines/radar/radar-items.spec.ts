import { describe, expect, it } from 'vitest'
import { mergeByTechnology, type RadarRule } from './radar-items'

const rule = (patch: Partial<RadarRule> & Pick<RadarRule, 'groupId' | 'level'>): RadarRule => ({
  technologyId: 'java',
  name: 'Java',
  versionLabel: '',
  sector: '백엔드',
  conflict: false,
  ...patch,
})

describe('mergeByTechnology (049 같은 기술은 점 하나)', () => {
  it('버전마다 나뉜 규칙을 하나로 묶고 가장 권하는 수준에 놓는다', () => {
    const [java, ...rest] = mergeByTechnology([
      rule({ groupId: 'g-8', level: 'prohibited', versionLabel: '8 이하' }),
      rule({ groupId: 'g-17', level: 'standard', versionLabel: '17 이상' }),
    ])
    expect(rest).toEqual([])
    expect(java).toMatchObject({ id: 'java', level: 'standard', versionLabel: '17 이상', groupId: 'g-17' })
    expect(java?.rules.map((r) => r.versionLabel)).toEqual(['17 이상', '8 이하'])
  })

  it('규칙 하나라도 충돌이면 점도 충돌, 기술이 다르면 점이 따로', () => {
    const items = mergeByTechnology([
      rule({ groupId: 'a', level: 'allowed', conflict: true }),
      rule({ groupId: 'b', level: 'assess' }),
      rule({ groupId: 'c', level: 'standard', technologyId: 'pg', name: 'PostgreSQL', sector: '데이터' }),
    ])
    expect(items.map((i) => [i.name, i.level, i.conflict])).toEqual([
      ['Java', 'allowed', true],
      ['PostgreSQL', 'standard', false],
    ])
  })
})
