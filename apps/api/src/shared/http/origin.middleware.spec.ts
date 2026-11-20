import { describe, expect, it } from 'vitest'
import { isOriginAllowed } from './origin.middleware.js'

const allowed = ['http://localhost:3000']

describe('isOriginAllowed', () => {
  it('읽기 요청은 항상 허용한다', () => {
    expect(isOriginAllowed('GET', 'https://evil.example', allowed)).toBe(true)
  })
  it('허용 목록의 출처만 상태 변경을 허용한다', () => {
    expect(isOriginAllowed('POST', 'http://localhost:3000', allowed)).toBe(true)
    expect(isOriginAllowed('POST', 'https://evil.example', allowed)).toBe(false)
  })
  it('Origin이 없는 비브라우저 요청은 허용한다', () => {
    expect(isOriginAllowed('DELETE', undefined, allowed)).toBe(true)
  })
})
