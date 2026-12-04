import { describe, expect, it, vi } from 'vitest'
import { DomainError } from './domain-error.js'
import { optional, orNullIfMissing } from './missing.js'

describe('orNullIfMissing', () => {
  it('없음·볼 수 없음만 null로 바꾼다', async () => {
    await expect(orNullIfMissing(Promise.reject(new DomainError('not-found', '없음')))).resolves.toBeNull()
    await expect(orNullIfMissing(Promise.reject(new DomainError('forbidden', '권한')))).resolves.toBeNull()
    await expect(orNullIfMissing(Promise.resolve(1))).resolves.toBe(1)
  })

  it('그 밖의 오류는 그대로 던진다', async () => {
    await expect(orNullIfMissing(Promise.reject(new Error('db down')))).rejects.toThrow('db down')
    await expect(orNullIfMissing(Promise.reject(new DomainError('validation', '형식')))).rejects.toThrow(
      '형식',
    )
  })
})

describe('optional', () => {
  it('실패를 경고로 남기고 null', async () => {
    const warn = vi.fn()
    await expect(
      optional(Promise.reject(new Error('timeout')), { warn } as never, '판정'),
    ).resolves.toBeNull()
    expect(warn).toHaveBeenCalledWith('판정 실패: timeout')
  })
})
