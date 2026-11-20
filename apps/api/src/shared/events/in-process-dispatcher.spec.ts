import { describe, expect, it } from 'vitest'
import { EventBus } from './in-process-dispatcher.js'

declare module './in-process-dispatcher.js' {
  interface DomainEventMap {
    'test.happened': { value: number }
  }
}

describe('EventBus', () => {
  it('등록 순서대로 구독자를 실행하고 오류를 호출자에게 전달한다', async () => {
    const bus = new EventBus()
    const seen: number[] = []
    bus.on('test.happened', (p) => {
      seen.push(p.value)
      return Promise.resolve()
    })
    bus.on('test.happened', (p) => {
      seen.push(p.value * 10)
      return Promise.reject(new Error('구독자 실패'))
    })
    await expect(bus.emit('test.happened', { value: 2 })).rejects.toThrow('구독자 실패')
    expect(seen).toEqual([2, 20])
  })
})
