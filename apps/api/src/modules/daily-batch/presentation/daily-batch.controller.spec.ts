import type { Response } from 'express'
import { describe, expect, it, vi } from 'vitest'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import type { DailyBatch, DailyBatchResult } from '../application/daily-batch.js'
import { DailyBatchController } from './daily-batch.controller.js'

const config = { CRON_SECRET: 'secret' } as AppConfig

function call(result: DailyBatchResult) {
  const batch = { run: () => Promise.resolve(result) } as unknown as DailyBatch
  const res = { status: vi.fn() }
  const body = new DailyBatchController(batch, config).daily('Bearer secret', res as unknown as Response)
  return { body, res }
}

describe('매일 배치 경로', () => {
  it('한 일이라도 실패하면 500으로 일마다 결과를 돌려준다', async () => {
    const result: DailyBatchResult = {
      ok: false,
      jobs: {
        'baseline-sunsets': { ok: false, ms: 3, error: 'DB 끊김' },
        'tech-intel': { ok: true, ms: 5, result: { notified: 1 } },
      },
    }
    const { body, res } = call(result)
    expect(await body).toEqual(result)
    expect(res.status).toHaveBeenCalledWith(500)
  })

  it('모두 성공하면 상태를 건드리지 않는다(200)', async () => {
    const { body, res } = call({ ok: true, jobs: { 'tech-intel': { ok: true, ms: 5, result: null } } })
    await body
    expect(res.status).not.toHaveBeenCalled()
  })
})
