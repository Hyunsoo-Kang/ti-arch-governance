import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'
import { principleV2Rest } from '../support/principle-fields.js'

type Project = {
  id: string
  code: string
  name: string
  division: string
  status: string
  startsOn: string | null
  endsOn: string | null
  systems: { id: string; name: string }[]
  etag: string
}
type ProjectRef = { code: string; division: string } | null

describe('프로젝트 (007 FR-030~FR-031)', () => {
  let t: TestApp
  let admin: TestUser
  let finArch: TestUser
  let airArch: TestUser
  let finDelivery: TestUser
  let finSales: TestUser
  let airSales: TestUser

  const call = (method: 'get' | 'post' | 'patch', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)

  const system = async (name: string, divisionCode = 'FIN') =>
    ((await call('post', '/systems', admin).send({ name, divisionCode }).expect(201)).body as { id: string })
      .id

  const project = async (user: TestUser, body: Record<string, unknown>, status = 201) =>
    (await call('post', '/projects', user).send(body).expect(status)).body as Project

  const adr = async (user: TestUser, body: Record<string, unknown>, status = 201) =>
    (
      await call('post', '/adrs', user)
        .send({
          area: 'TA',
          title: `결정 ${Math.random()}`,
          scope: { kind: 'divisions', codes: ['FIN'] },
          ...body,
        })
        .expect(status)
    ).body as { code: string }

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(async () => {
    await resetDatabase()
    admin = await createUser({ grants: [{ role: 'admin' }] })
    finArch = await createUser({ grants: [{ role: 'architect', division: 'FIN', area: 'TA' }] })
    airArch = await createUser({ grants: [{ role: 'architect', division: 'AIR', area: 'TA' }] })
    finDelivery = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    finSales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
    airSales = await createUser({ grants: [{ role: 'sales', division: 'AIR' }] })
  })

  it('관리자·그 부문 아키텍트만 등록하고, 부문 안 코드는 고유하다', async () => {
    const sys = await system('정산 배치')
    const created = await project(finArch, {
      divisionCode: 'FIN',
      code: 'ngb',
      name: '차세대 정산',
      startsOn: '2027-01-01',
      endsOn: '2027-12-31',
      systemIds: [sys],
    })
    expect(created).toMatchObject({ code: 'NGB', division: 'FIN', status: 'active', systems: [{ id: sys }] })
    await project(airArch, { divisionCode: 'FIN', code: 'X1', name: '남의 부문' }, 403)
    await project(finDelivery, { divisionCode: 'FIN', code: 'X2', name: '수행팀' }, 403)
    await project(admin, { divisionCode: 'FIN', code: 'NGB', name: '중복' }, 409)
    await project(admin, { divisionCode: 'AIR', code: 'NGB', name: '다른 부문은 같은 코드 가능' })
    await project(
      admin,
      { divisionCode: 'FIN', code: 'BAD', name: '기간', startsOn: '2027-02-01', endsOn: '2027-01-01' },
      400,
    )

    const audit = await ownerDb().auditEntry.findFirst({
      where: { action: 'project.created', targetId: created.id },
    })
    expect(audit?.after).toMatchObject({ projectCode: 'NGB', systems: ['정산 배치'] })
  })

  it('수정은 If-Match가 필요하고 충돌하면 409, 부문은 바꿀 수 없다', async () => {
    const p = await project(finArch, { divisionCode: 'FIN', code: 'NGB', name: '차세대 정산' })
    await call('patch', `/projects/${p.id}`, finArch).send({ name: '새 이름' }).expect(400)
    const updated = (
      await call('patch', `/projects/${p.id}`, finArch)
        .set('If-Match', p.etag)
        .send({ name: '새 이름', status: 'closed' })
        .expect(200)
    ).body as Project
    expect(updated).toMatchObject({ name: '새 이름', status: 'closed' })
    await call('patch', `/projects/${p.id}`, finArch)
      .set('If-Match', p.etag)
      .send({ name: '늦은 변경' })
      .expect(409)
    await call('patch', `/projects/${p.id}`, finArch)
      .set('If-Match', updated.etag)
      .send({ divisionCode: 'AIR' })
      .expect(400)
    await call('patch', `/projects/${p.id}`, airArch)
      .set('If-Match', updated.etag)
      .send({ name: 'x' })
      .expect(404)
    const log = await ownerDb().auditEntry.findFirst({ where: { action: 'project.updated', targetId: p.id } })
    expect(log?.before).toMatchObject({ name: '차세대 정산', status: 'active' })
  })

  it('종료·다시 진행(015): 관리자만, If-Match 충돌은 409, 감사에 상태 전후, 진행 목록에서 빠졌다 돌아온다', async () => {
    const p = await project(finArch, { divisionCode: 'FIN', code: 'NGB', name: '차세대 정산' })
    const close = (user: TestUser, etag: string, status: 'active' | 'closed') =>
      call('patch', `/projects/${p.id}`, user).set('If-Match', etag).send({ status })
    const codes = async (status: 'active' | 'closed') =>
      (
        (await call('get', `/projects?status=${status}`, finSales).expect(200)).body as { items: Project[] }
      ).items.map((i) => i.code)

    await close(finDelivery, p.etag, 'closed').expect(403)
    await close(finSales, p.etag, 'closed').expect(403)
    await close(airArch, p.etag, 'closed').expect(404)
    await call('patch', `/projects/${p.id}`, finArch)
      .set('If-Match', p.etag)
      .send({ status: 'paused' })
      .expect(400)

    const closed = (await close(finArch, p.etag, 'closed').expect(200)).body as Project
    expect(closed.status).toBe('closed')
    expect(await codes('active')).toEqual([])
    expect(await codes('closed')).toEqual(['NGB'])

    await close(admin, p.etag, 'active').expect(409)
    const reopened = (await close(admin, closed.etag, 'active').expect(200)).body as Project
    expect(reopened.status).toBe('active')
    expect(await codes('active')).toEqual(['NGB'])
    const logs = await ownerDb().auditEntry.findMany({
      where: { action: 'project.updated', targetId: p.id },
      orderBy: { id: 'asc' },
    })
    expect(logs.map((l) => [l.before, l.after])).toMatchObject([
      [{ status: 'active' }, { status: 'closed' }],
      [{ status: 'closed' }, { status: 'active' }],
    ])
  })

  it('같은 부문 사람은 영업도 읽고, 다른 부문은 목록에 없다', async () => {
    const p = await project(admin, { divisionCode: 'FIN', code: 'NGB', name: '차세대 정산' })
    const list = async (user: TestUser) =>
      ((await call('get', '/projects', user).expect(200)).body as { items: Project[] }).items.map(
        (i) => i.code,
      )
    expect(await list(finSales)).toEqual(['NGB'])
    expect(await list(airSales)).toEqual([])
    await call('get', `/projects/${p.id}`, finSales).expect(200)
    await call('get', `/projects/${p.id}`, airSales).expect(404)
    const searched = (await call('get', '/projects?q=차세대', finDelivery).expect(200)).body as {
      total: number
    }
    expect(searched.total).toBe(1)
  })

  it('ADR에 프로젝트를 붙이고 목록에서 프로젝트·없음으로 거른다', async () => {
    await project(admin, { divisionCode: 'FIN', code: 'NGB', name: '차세대 정산' })
    await project(admin, { divisionCode: 'AIR', code: 'AIR1', name: '다른 부문' })
    const linked = await adr(finArch, { projectCode: 'FIN/NGB' })
    const plain = await adr(finArch, {})
    await adr(finArch, { projectCode: 'AIR/AIR1' }, 400)
    await adr(finArch, { projectCode: 'FIN/NOPE' }, 400)

    const codes = async (filter: string) =>
      (
        (await call('get', `/adrs?project=${filter}`, finArch).expect(200)).body as {
          items: { code: string; project: ProjectRef }[]
        }
      ).items
    expect((await codes('FIN/NGB')).map((i) => i.code)).toEqual([linked.code])
    expect((await codes('FIN/NGB'))[0]?.project).toMatchObject({ code: 'NGB', division: 'FIN' })
    expect((await codes('none')).map((i) => i.code)).toEqual([plain.code])

    const detail = (await call('get', `/artifacts/${linked.code}`, finArch).expect(200)).body as {
      project: ProjectRef
    }
    expect(detail.project).toMatchObject({ code: 'NGB' })
  })

  it('메타데이터 수정으로 바꾸고 해제한다. PRN·종료된 프로젝트는 거부하고 감사에 전후 값', async () => {
    const p = await project(admin, { divisionCode: 'FIN', code: 'NGB', name: '차세대 정산' })
    const { code } = await adr(finArch, {})
    const etag = async () =>
      ((await call('get', `/artifacts/${code}`, finArch).expect(200)).body as { etag: string }).etag
    await call('patch', `/artifacts/${code}/metadata`, finArch)
      .set('If-Match', await etag())
      .send({ projectCode: 'FIN/NGB' })
      .expect(200)
    const log = await ownerDb().auditEntry.findFirst({
      where: { action: 'artifact.project_changed', targetId: code },
    })
    expect(log).toMatchObject({ before: { project: null }, after: { project: 'FIN/NGB' } })
    await call('patch', `/artifacts/${code}/metadata`, finArch)
      .set('If-Match', await etag())
      .send({ projectCode: null })
      .expect(200)

    await call('patch', `/projects/${p.id}`, admin)
      .set('If-Match', p.etag)
      .send({ status: 'closed' })
      .expect(200)
    await call('patch', `/artifacts/${code}/metadata`, finArch)
      .set('If-Match', await etag())
      .send({ projectCode: 'FIN/NGB' })
      .expect(400)

    const principle = (
      await call('post', '/principles', finArch)
        .send({
          area: 'TA',
          name: '원칙',
          scope: { kind: 'divisions', codes: ['FIN'] },
          statement: 's',
          ...principleV2Rest,
        })
        .expect(201)
    ).body as { code: string }
    await project(admin, { divisionCode: 'FIN', code: 'OPEN', name: '열린 프로젝트' })
    const prnEtag = (
      (await call('get', `/artifacts/${principle.code}`, finArch).expect(200)).body as { etag: string }
    ).etag
    await call('patch', `/artifacts/${principle.code}/metadata`, finArch)
      .set('If-Match', prnEtag)
      .send({ projectCode: 'FIN/OPEN' })
      .expect(400)
  })

  it('시스템을 병합하면 프로젝트 관련 시스템이 남는 시스템으로 옮겨진다', async () => {
    const from = await system('옛 정산')
    const into = await system('새 정산')
    const p = await project(admin, {
      divisionCode: 'FIN',
      code: 'NGB',
      name: '차세대 정산',
      systemIds: [from],
    })
    await call('post', `/systems/${from}/merge`, admin).send({ intoId: into }).expect(200)
    const after = (await call('get', `/projects/${p.id}`, admin).expect(200)).body as Project
    expect(after.systems.map((s) => s.id)).toEqual([into])
  })

  it('리뷰 목록도 프로젝트로 거를 수 있다(필터 형식 검사)', async () => {
    await call('get', '/reviews?project=none', finArch).expect(200)
    await call('get', '/reviews?project=FIN/NGB', finArch).expect(200)
    await call('get', '/reviews?project=bad', finArch).expect(400)
  })
})
