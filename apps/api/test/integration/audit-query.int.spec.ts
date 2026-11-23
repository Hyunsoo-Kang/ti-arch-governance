import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

type Page = {
  items: { action: string; actor: { id: string } | null; targetId: string | null }[]
  nextCursor: string | null
  total: number
  page: number
}

describe('감사 이력 조회 (US4)', () => {
  let t: TestApp
  const get = (query: string, user: TestUser) =>
    t.http().get(`/api/v1/audit${query}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  async function seed(actorId: string) {
    const at = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000)
    const base = { targetType: 'user', traceId: 'test' }
    await ownerDb().auditEntry.createMany({
      data: [
        { ...base, action: 'auth.login.succeeded', actorId, occurredAt: at(10), targetId: actorId },
        {
          ...base,
          action: 'role.granted',
          actorId,
          occurredAt: at(3),
          targetId: 'u-1',
          after: { roles: ['sales'] },
        },
        { ...base, action: 'role.revoked', actorId, occurredAt: at(2), targetId: 'u-1' },
        {
          ...base,
          action: 'auth.login.succeeded',
          actorId: null,
          actorEmail: 'kim@example.com',
          occurredAt: at(1),
        },
        {
          ...base,
          action: 'artifact.created',
          actorId,
          occurredAt: at(0),
          targetType: 'artifact',
          targetId: 'ADR-0001',
        },
      ],
    })
  }

  it('관리자·감사자만 조회하고 일반 사용자는 403', async () => {
    const admin = await createUser({ grants: [{ role: 'admin' }] })
    const auditor = await createUser({ grants: [{ role: 'auditor' }] })
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    await get('', admin).expect(200)
    await get('', auditor).expect(200)
    await get('', architect).expect(403)
  })

  it('기간·행위자·대상·행위 접두로 거르고 최신순 커서로 넘긴다', async () => {
    const auditor = await createUser({ grants: [{ role: 'auditor' }], name: '감사담당' })
    await seed(auditor.id)
    const actions = async (query: string) =>
      ((await get(query, auditor).expect(200)).body as Page).items.map((i) => i.action)

    expect(await actions('')).toEqual([
      'artifact.created',
      'auth.login.succeeded',
      'role.revoked',
      'role.granted',
      'auth.login.succeeded',
    ])
    const week = new Date(Date.now() - 7 * 86_400_000).toISOString()
    expect(await actions(`?from=${week}&actionPrefix=role.`)).toEqual(['role.revoked', 'role.granted'])
    expect(await actions('?targetType=artifact&targetId=ADR-0001')).toEqual(['artifact.created'])
    expect(await actions(`?actorId=${auditor.id}&actionPrefix=auth.`)).toEqual(['auth.login.succeeded'])
    expect(await actions('?actor=kim@')).toEqual(['auth.login.succeeded'])
    expect(await actions(`?actor=${encodeURIComponent('감사담당')}&actionPrefix=role.`)).toHaveLength(2)

    const first = (await get('?limit=2', auditor).expect(200)).body as Page
    expect(first.items).toHaveLength(2)
    const second = (await get(`?limit=2&cursor=${first.nextCursor}`, auditor).expect(200)).body as Page
    expect(second.items.map((i) => i.action)).toEqual(['role.revoked', 'role.granted'])
    const third = (await get(`?limit=2&cursor=${second.nextCursor}`, auditor).expect(200)).body as Page
    expect(third).toMatchObject({
      items: [{ action: 'auth.login.succeeded', actor: { id: auditor.id } }],
      nextCursor: null,
    })
    // 번호 페이지: 전체 건수와 함께 같은 순서로 나뉜다
    const byPage = (await get('?limit=2&page=2', auditor).expect(200)).body as Page
    expect(byPage).toMatchObject({ total: 5, page: 2 })
    expect(byPage.items.map((i) => i.action)).toEqual(second.items.map((i) => i.action))
    await get('?cursor=abc', auditor).expect(400)
    await get('?from=yesterday', auditor).expect(400)
  })

  it('수정·삭제 경로가 없다', async () => {
    const admin = await createUser({ grants: [{ role: 'admin' }] })
    const spec = JSON.parse(readFileSync(new URL('../../src/openapi.json', import.meta.url), 'utf8')) as {
      paths: Record<string, Record<string, unknown>>
    }
    expect(Object.keys(spec.paths['/api/v1/audit'] ?? {})).toEqual(['get'])
    for (const method of ['patch', 'delete', 'put'] as const)
      await t
        .http()
        [method]('/api/v1/audit')
        .set('Origin', TEST_ORIGIN)
        .set('Cookie', admin.cookie)
        .expect(404)
  })
})
