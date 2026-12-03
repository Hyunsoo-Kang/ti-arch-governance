import { describe, expect, it } from 'vitest'
import { fileSize } from './file-size'

describe('fileSize', () => {
  it('rounds to KB with a 1KB floor and switches to MB at 1MiB', () => {
    expect(fileSize(10)).toBe('1KB')
    expect(fileSize(2048)).toBe('2KB')
    expect(fileSize(1024 * 1024 * 1.5)).toBe('1.5MB')
  })
})
