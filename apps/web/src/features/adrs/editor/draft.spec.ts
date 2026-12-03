import { describe, expect, it } from 'vitest'
import { bodyOf, type Draft, newOptionNumbers, type Version } from './draft'

const option = (key: string, name: string, no?: number) => ({
  key,
  ...(no !== undefined ? { no } : {}),
  name,
  description: '',
  pros: ['', ' 빠름 '],
  cons: [],
})

const draft = (patch: Partial<Draft> = {}): Draft => ({
  title: '제목',
  scope: { kind: 'common' },
  context: '',
  drivers: [' a ', ''],
  options: [option('k1', '갑', 1), option('k2', ''), option('k3', '을')],
  decisionKey: 'k3',
  rationale: '이유',
  consequences: { positive: [''], negative: [], risks: [] },
  technologies: [],
  systems: [],
  grounds: [],
  supersedes: [],
  ...patch,
})

describe('bodyOf', () => {
  it('빈 대안·빈 줄을 빼고 번호 없는 결정은 보낸 순서로 가리킨다', () => {
    const body = bodyOf(draft())
    expect(body.drivers).toEqual(['a'])
    expect(body.options.map((o) => o.name)).toEqual(['갑', '을'])
    expect(body.options[0]?.pros).toEqual(['빠름'])
    expect(body.decision).toEqual({ optionKey: 'index:1', rationale: '이유' })
    expect(body.consequences.positive).toEqual([])
  })
  it('번호 있는 대안을 고르면 no:N', () => {
    expect(bodyOf(draft({ decisionKey: 'k1' })).decision?.optionKey).toBe('no:1')
    expect(bodyOf(draft({ decisionKey: null })).decision).toBeNull()
  })
})

describe('newOptionNumbers', () => {
  it('새로 매긴 번호를 보낸 순서대로 화면 키에 붙인다', () => {
    const saved = { options: [{ no: 1 }, { no: 2 }] } as unknown as Version
    expect(newOptionNumbers(draft(), saved)).toEqual(new Map([['k3', 2]]))
  })
})
