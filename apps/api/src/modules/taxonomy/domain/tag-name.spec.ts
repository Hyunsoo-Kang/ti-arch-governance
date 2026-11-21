import { describe, expect, it } from 'vitest'
import { normalizeTagName, normalizeTagNames } from './tag-name.js'

describe('태그 이름', () => {
  it('소문자·공백 하나로 정규화하고 앞의 #을 뗀다', () => {
    expect(normalizeTagName('  #Kafka   Streams ')).toBe('kafka streams')
    expect(normalizeTagName('MSA')).toBe('msa')
    expect(normalizeTagName('클라우드 네이티브')).toBe('클라우드 네이티브')
  })

  it('비었거나 50자를 넘으면 거부하고 같은 태그는 하나로 합친다', () => {
    expect(() => normalizeTagName('#  ')).toThrow()
    expect(() => normalizeTagName('a'.repeat(51))).toThrow()
    expect(normalizeTagNames(['Kafka', 'kafka ', '#KAFKA', 'redis'])).toEqual(['kafka', 'redis'])
  })
})
