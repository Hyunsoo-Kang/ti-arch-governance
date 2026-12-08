import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

type Client = { id: string; name: string; active: boolean; canManage: boolean; projectCount: number }

describe('고객사 (053)', () => {
  let t: TestApp
  let admin: TestUser
  let finArch: TestUser
  let finSales: TestUser
  let airArch: TestUser

  const call = (method: 'get' | 'post' | 'patch', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)

  const createClient = async (user: TestUser, body: Record<string, unknown> = {}) =>
    (
      await call('post', '/clients', user)
        .send({ divisionCode: 'FIN', name: '삼성생명', ...body })
        .expect(201)
    ).body as Client

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(async () => {
    await t.close()
  })
  beforeEach(async () => {
    await resetDatabase()
    admin = await createUser({ grants: [{ role: 'admin' }] })
    finArch = await createUser({ grants: [{ role: 'architect', division: 'FIN', area: 'TA' }] })
    finSales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
    airArch = await createUser({ grants: [{ role: 'architect', division: 'AIR', area: 'TA' }] })
  })

  it('부문 아키텍트가 만들고, 같은 부문 이름은 겹칠 수 없고, 다른 부문 사람에게는 안 보인다', async () => {
    const client = await createClient(finArch, { aliases: ['SLI', 'sli'] })
    expect(client).toMatchObject({ name: '삼성생명', active: true, canManage: true })
    await call('post', '/clients', finArch).send({ divisionCode: 'FIN', name: '삼성생명' }).expect(409)
    await call('post', '/clients', airArch).send({ divisionCode: 'FIN', name: '한화생명' }).expect(403)
    await call('post', '/clients', finSales).send({ divisionCode: 'FIN', name: '한화생명' }).expect(403)
    await call('post', '/clients', admin).send({ divisionCode: 'COMMON', name: '전사' }).expect(400)

    const seen = (await call('get', '/clients', finSales).expect(200)).body as Client[]
    expect(seen.map((c) => [c.name, c.canManage])).toEqual([['삼성생명', false]])
    expect((await call('get', '/clients', airArch).expect(200)).body).toEqual([])
    const audit = await ownerDb().auditEntry.findMany({ where: { action: 'client.created' } })
    expect(audit).toHaveLength(1)
  })

  it('프로젝트·시스템은 자기 부문의 사용 중인 고객사만 고르고, 사용 중지된 고객사는 그대로 둘 수는 있다', async () => {
    const sli = await createClient(finArch)
    const air = await createClient(admin, { divisionCode: 'AIR', name: '아시아나항공' })

    await call('post', '/projects', finArch)
      .send({ divisionCode: 'FIN', code: 'BAD', name: '잘못', clientId: air.id })
      .expect(400)
    const project = (
      await call('post', '/projects', finArch)
        .send({ divisionCode: 'FIN', code: 'EOS', name: '현대화', clientId: sli.id })
        .expect(201)
    ).body as { id: string; etag: string; client: { name: string } }
    expect(project.client).toMatchObject({ name: '삼성생명' })

    const system = (
      await call('post', '/systems', admin)
        .send({ divisionCode: 'FIN', name: '삼성생명 Open API', clientId: sli.id })
        .expect(201)
    ).body as { id: string; client: { name: string } }
    expect(system.client).toMatchObject({ name: '삼성생명' })
    // 부문을 옮기면서 옛 부문 고객사를 그대로 두면 거부한다
    await call('patch', `/systems/${system.id}`, admin).send({ divisionCode: 'AIR' }).expect(400)

    await call('patch', `/clients/${sli.id}`, finArch).send({ active: false }).expect(200)
    await call('post', '/projects', finArch)
      .send({ divisionCode: 'FIN', code: 'NEW', name: '새것', clientId: sli.id })
      .expect(400)
    const renamed = (
      await call('patch', `/projects/${project.id}`, finArch)
        .set('If-Match', project.etag)
        .send({ name: '현대화 1차', clientId: sli.id })
        .expect(200)
    ).body as { name: string; client: { name: string } }
    expect(renamed).toMatchObject({ name: '현대화 1차', client: { name: '삼성생명' } })

    const listed = (await call('get', `/projects?clientId=${sli.id}`, finSales).expect(200)).body as {
      items: { id: string }[]
    }
    expect(listed.items.map((p) => p.id)).toEqual([project.id])
    const clients = (await call('get', '/clients?includeInactive=true', finArch).expect(200)).body as Client[]
    expect(clients.find((c) => c.id === sli.id)).toMatchObject({ active: false, projectCount: 1 })
  })
})
