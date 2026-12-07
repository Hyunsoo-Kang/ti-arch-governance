import { describe, expect, it } from 'vitest'
import { isVersionToken, splitTechVersion } from './tech-name.js'

describe('splitTechVersion (047 기술 버전)', () => {
  it.each([
    ['Oracle Database 11g', 'Oracle Database', '11g'],
    ['Java 8', 'Java', '8'],
    ['Apache Kafka 3.5+', 'Apache Kafka', '3.5'],
    ['Java 17 이상', 'Java', '17'],
    ['Spring Boot 3.x', 'Spring Boot', '3.x'],
    ['Node.js v20', 'Node.js', '20'],
    ['Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9'],
  ])('%s → %s / %s', (raw, name, version) => {
    expect(splitTechVersion(raw)).toEqual({ name, version })
  })

  it('버전이 없으면 이름 그대로', () => {
    expect(splitTechVersion(' PostgreSQL ')).toEqual({ name: 'PostgreSQL', version: null })
    expect(splitTechVersion('S3')).toEqual({ name: 'S3', version: null })
    expect(splitTechVersion('11g')).toEqual({ name: '11g', version: null })
  })

  it('버전 낱말을 알아본다', () => {
    expect(['19c', '3.5+', '8', 'v2'].every(isVersionToken)).toBe(true)
    expect(['Oracle', 'DB', 'x86'].some(isVersionToken)).toBe(false)
  })
})
