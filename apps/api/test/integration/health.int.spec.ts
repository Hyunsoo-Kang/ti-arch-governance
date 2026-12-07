import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Database } from '../../src/shared/prisma/transaction.js'
import { createTestApp, type TestApp } from '../support/app.js'

describe('헬스체크·루트', () => {
  let t: TestApp
  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(async () => {
    await t.close()
  })

  it('루트(/)는 로그인 없이 서비스 안내를 준다', async () => {
    const res = await t.http().get('/').expect(200)
    expect(res.body).toEqual({
      service: 'ti-arch-governance-api',
      health: '/api/v1/health',
      docs: '/api/v1/docs',
    })
  })

  it('DB에 닿으면 200, 캐시하지 않는다', async () => {
    const res = await t.http().get('/api/v1/health').expect(200)
    expect(res.body).toEqual({ status: 'ok', database: 'up' })
    expect(res.headers['cache-control']).toBe('no-store')
  })

  it('DB에 닿지 않으면 503', async () => {
    const client = t.app.get(Database).client
    const spy = vi.spyOn(client, '$queryRaw').mockRejectedValueOnce(new Error('connection refused'))
    const res = await t.http().get('/api/v1/health').expect(503)
    expect(res.body).toEqual({ status: 'error', database: 'down' })
    spy.mockRestore()
  })

  it('다른 경로는 여전히 접두사 아래에만 있다', async () => {
    await t.http().get('/health').expect(404)
  })
})
