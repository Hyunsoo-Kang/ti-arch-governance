import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { principleV2Rest } from '../support/principle-fields.js'
import { createUser, type TestUser } from '../support/session.js'

type ProjectRef = { code: string; division: string; name: string } | null

describe('원칙의 프로젝트 (067)', () => {
  let t: TestApp
  const call = (method: 'get' | 'post' | 'patch', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  async function setup() {
    const admin = await createUser({ grants: [{ role: 'admin' }] })
    const finTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const finTa2 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const client = async (name: string) =>
      (
        (await call('post', '/clients', admin).send({ divisionCode: 'FIN', name }).expect(201)).body as {
          id: string
        }
      ).id
    const sli = await client('삼성생명')
    const other = await client('다른생명')
    const project = async (code: string, clientId: string | null) =>
      call('post', '/projects', admin)
        .send({ divisionCode: 'FIN', code, name: `프로젝트 ${code}`, ...(clientId ? { clientId } : {}) })
        .expect(201)
    await project('EOS', sli)
    await project('OTH', other)
    await project('INH', null)
    return { admin, finTa, finTa2, sli, other }
  }

  const create = (user: TestUser, scope: unknown, extra: Record<string, unknown> = {}) =>
    call('post', '/principles', user).send({
      area: 'TA',
      name: `[RQ-${Math.floor(Math.random() * 1000)}] 원칙`,
      scope,
      statement: '서술',
      ...principleV2Rest,
      ...extra,
    })

  it('고객사 범위 원칙은 그 고객사 프로젝트에만 붙고, 목록·상세·메타데이터로 다룬다', async () => {
    const { finTa, sli } = await setup()
    const scope = { kind: 'clients', ids: [sli] }
    await create(finTa, scope, { projectCode: 'FIN/OTH' }).expect(400)
    await create(finTa, scope, { projectCode: 'FIN/INH' }).expect(400)
    await create(finTa, { kind: 'divisions', codes: ['FIN'] }, { projectCode: 'FIN/EOS' }).expect(400)

    const { code } = (await create(finTa, scope, { projectCode: 'FIN/EOS' }).expect(201)).body as {
      code: string
    }
    const plain = ((await create(finTa, scope).expect(201)).body as { code: string }).code

    const detail = (await call('get', `/principles/${code}`, finTa).expect(200)).body as {
      project: ProjectRef
      etag: string
    }
    expect(detail.project).toMatchObject({ code: 'EOS', division: 'FIN' })

    const listed = async (query: string) =>
      (
        (await call('get', `/principles${query}`, finTa).expect(200)).body as {
          items: { code: string; project: ProjectRef }[]
        }
      ).items
    expect((await listed('?project=FIN/EOS')).map((i) => i.code)).toEqual([code])
    expect((await listed('?project=none')).map((i) => i.code)).toEqual([plain])
    expect((await listed('')).find((i) => i.code === code)?.project).toMatchObject({ code: 'EOS' })
    await call('get', '/principles?project=bad key', finTa).expect(400)

    // 메타데이터로 풀고 다른 고객사 프로젝트는 거부
    await call('patch', `/artifacts/${code}/metadata`, finTa)
      .set('If-Match', detail.etag)
      .send({ projectCode: null })
      .expect(200)
    const etag = ((await call('get', `/artifacts/${code}`, finTa).expect(200)).body as { etag: string }).etag
    await call('patch', `/artifacts/${code}/metadata`, finTa)
      .set('If-Match', etag)
      .send({ projectCode: 'FIN/OTH' })
      .expect(400)
  })

  it('범위에서 프로젝트 고객사가 빠지면 저장은 되고 연결이 풀리며 감사에 남는다', async () => {
    const { finTa, sli, other } = await setup()
    const { code } = (
      await create(finTa, { kind: 'clients', ids: [sli] }, { projectCode: 'FIN/EOS' }).expect(201)
    ).body as { code: string }
    const v1 = (await call('get', `/principles/${code}/versions/1`, finTa).expect(200)).body as {
      etag: string
    }
    // 고객사를 더해도 그대로
    const saved = (
      await call('patch', `/principles/${code}/versions/1`, finTa)
        .set('If-Match', v1.etag)
        .send({ scope: { kind: 'clients', ids: [sli, other] } })
        .expect(200)
    ).body as { etag: string }
    expect(
      ((await call('get', `/principles/${code}`, finTa).expect(200)).body as { project: ProjectRef }).project,
    ).not.toBeNull()

    await call('patch', `/principles/${code}/versions/1`, finTa)
      .set('If-Match', saved.etag)
      .send({ scope: { kind: 'clients', ids: [other] } })
      .expect(200)
    expect(
      ((await call('get', `/principles/${code}`, finTa).expect(200)).body as { project: ProjectRef }).project,
    ).toBeNull()
    const log = await ownerDb().auditEntry.findFirst({
      where: { action: 'artifact.project_changed', targetId: code },
      orderBy: { occurredAt: 'desc' },
    })
    expect(log).toMatchObject({
      before: { project: 'FIN/EOS' },
      after: { project: null, reason: 'client_out_of_scope' },
    })
  })

  it('카탈로그 항목에 프로젝트가 붙고 프로젝트로 거른다', async () => {
    const { finTa, finTa2, sli } = await setup()
    const approve = async (code: string) => {
      await call('post', `/principles/${code}/versions/1/review-request`, finTa)
        .send({ reviewerIds: [finTa2.id] })
        .expect(201)
      await call('post', `/principles/${code}/versions/1/decisions`, finTa2)
        .send({ decision: 'approve' })
        .expect(200)
    }
    const scope = { kind: 'clients', ids: [sli] }
    const linked = (
      (await create(finTa, scope, { projectCode: 'FIN/EOS' }).expect(201)).body as { code: string }
    ).code
    const plain = ((await create(finTa, scope).expect(201)).body as { code: string }).code
    await approve(linked)
    await approve(plain)

    type Area = { area: string; principles: { code: string; project: ProjectRef }[] }
    const catalog = async (query: string) =>
      ((await call('get', `/principles/catalog${query}`, finTa).expect(200)).body as Area[]).flatMap(
        (a) => a.principles,
      )
    const all = await catalog('?division=FIN')
    expect(all.find((p) => p.code === linked)?.project).toMatchObject({ code: 'EOS' })
    expect(all.find((p) => p.code === plain)?.project).toBeNull()
    expect((await catalog('?division=FIN&project=FIN/EOS')).map((p) => p.code)).toEqual([linked])
    expect((await catalog('?project=none')).map((p) => p.code)).toEqual([plain])
  })
})
