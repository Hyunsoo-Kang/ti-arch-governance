import { describe, expect, it } from 'vitest'
import type { Subject } from '../../../shared/authz/index.js'
import { canEditStack, checkStack, type ServerInput } from './stack.js'

const server = (patch: Partial<ServerInput> = {}): ServerInput => ({
  role: 'was',
  environment: 'prod',
  name: ' AP 서버 ',
  count: 2,
  cpuCores: 8,
  memoryGb: 32,
  components: [{ technologyId: 't1', version: ' 8.5.4 ', note: '  ' }],
  ...patch,
})

const subject = (
  role: Subject['assignments'][number]['role'],
  divisionCode: 'FIN' | 'AIR' | null = 'FIN',
): Subject => ({
  userId: 'u',
  active: true,
  assignments: [{ role, architectArea: null, divisionCode }],
})

describe('checkStack', () => {
  it('이름·버전 앞뒤 공백을 지우고 빈 메모는 null', () => {
    expect(checkStack([server()])).toEqual([
      {
        role: 'was',
        environment: 'prod',
        name: 'AP 서버',
        count: 2,
        cpuCores: 8,
        memoryGb: 32,
        components: [{ technologyId: 't1', version: '8.5.4', note: null }],
      },
    ])
  })

  it.each(['', 'latest', 'v3.2', '3.x 이상'])('버전 %j는 거부', (version) => {
    expect(() => checkStack([server({ components: [{ technologyId: 't1', version }] })])).toThrow(
      /정확한 설치 버전/,
    )
  })

  it.each(['9.0.80', '19.21.0.0', '1.24.0-r1', '8u392', '21.0.2+13'])('버전 %j는 받는다', (version) => {
    expect(
      checkStack([server({ components: [{ technologyId: 't1', version }] })])[0]?.components[0]?.version,
    ).toBe(version)
  })

  it('같은 서버에 같은 기술 두 번은 거부', () => {
    const components = [
      { technologyId: 't1', version: '1.0' },
      { technologyId: 't1', version: '2.0' },
    ]
    expect(() => checkStack([server({ components })])).toThrow(/두 번/)
  })

  it('빈 서버 이름은 거부', () => {
    expect(() => checkStack([server({ name: '  ' })])).toThrow(/서버 이름/)
  })
})

describe('canEditStack', () => {
  it('관리자, 그 부문 아키텍트·수행팀만', () => {
    expect(canEditStack(subject('admin', null), 'FIN')).toBe(true)
    expect(canEditStack(subject('architect'), 'FIN')).toBe(true)
    expect(canEditStack(subject('delivery'), 'FIN')).toBe(true)
    expect(canEditStack(subject('architect', 'AIR'), 'FIN')).toBe(false)
    expect(canEditStack(subject('sales'), 'FIN')).toBe(false)
  })
})
