import { describe, expect, it } from 'vitest'
import { DailyBatch } from './daily-batch.js'

const job = (run: () => Promise<unknown>) => ({ run }) as never

describe('매일 배치 묶음', () => {
  it('한 일이 실패해도 나머지는 순서대로 돌고, 실패를 결과에 남긴다', async () => {
    const order: string[] = []
    const ok = (name: string) => () => {
      order.push(name)
      return Promise.resolve({ name })
    }
    const batch = new DailyBatch(
      job(ok('adr')),
      job(() => {
        order.push('sunset')
        return Promise.reject(new Error('DB 끊김'))
      }),
      job(ok('finding')),
      job(ok('compliance')),
      job(ok('intel')),
      { refresh: ok('samples') } as never,
    )
    const result = await batch.run(new Date('2026-12-07T22:00:00Z'))
    expect(order).toEqual(['adr', 'sunset', 'finding', 'compliance', 'intel', 'samples'])
    expect(result.ok).toBe(false)
    expect(result.jobs['baseline-sunsets']).toMatchObject({ ok: false, error: 'DB 끊김' })
    expect(result.jobs['tech-intel']).toMatchObject({ ok: true, result: { name: 'intel' } })
  })
})
