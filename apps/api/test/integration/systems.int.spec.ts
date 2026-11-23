import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { ArtifactKernel } from '../../src/modules/artifacts/index.js'
import { SUBJECT_READER, type SubjectReader } from '../../src/modules/users/index.js'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

type System = {
  id: string
  name: string
  aliases: string[]
  division: { code: string }
  active: boolean
  mergedInto: { id: string } | null
}
type Page = { items: System[]; total: number }

describe('대상 시스템 목록 (004 FR-005, research D10)', () => {
  let t: TestApp
  const req = (method: 'get' | 'post' | 'patch', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  it('ADR을 만들 수 있는 사용자가 권한 범위 부문으로 등록하고, 겹치면 기존 시스템과 함께 409를 돌려준다', async () => {
    const delivery = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })

    const created = (
      await req('post', '/systems', delivery)
        .send({ name: ' 차세대  계정계 ', aliases: ['NGB'], divisionCode: 'FIN' })
        .expect(201)
    ).body as System
    expect(created).toMatchObject({ name: '차세대 계정계', aliases: ['NGB'], division: { code: 'FIN' } })

    await req('post', '/systems', delivery).send({ name: '항공 예약', divisionCode: 'AIR' }).expect(403)
    await req('post', '/systems', delivery).send({ name: '공통 포털', divisionCode: 'COMMON' }).expect(403)
    await req('post', '/systems', sales).send({ name: '영업 시스템', divisionCode: 'FIN' }).expect(403)

    const dup = await req('post', '/systems', architect)
      .send({ name: 'ngb', divisionCode: 'FIN' })
      .expect(409)
    expect((dup.body as { existing: System }).existing.id).toBe(created.id)

    const found = (await req('get', '/systems?q=계정', sales).expect(200)).body as Page
    expect(found.items.map((s) => s.id)).toEqual([created.id])
  })

  it('관리자만 고치고 병합하며, 병합된 시스템은 목록에서 빠지고 감사에 남는다', async () => {
    const admin = await createUser({ grants: [{ role: 'admin' }] })
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const a = (
      await req('post', '/systems', architect).send({ name: '계정계', divisionCode: 'FIN' }).expect(201)
    ).body as System
    const b = (
      await req('post', '/systems', architect).send({ name: '코어뱅킹', divisionCode: 'FIN' }).expect(201)
    ).body as System

    await req('patch', `/systems/${a.id}`, architect).send({ name: '계정계 2' }).expect(403)
    const renamed = (
      await req('patch', `/systems/${a.id}`, admin)
        .send({ name: '계정계 v2', divisionCode: 'COMMON' })
        .expect(200)
    ).body as System
    expect(renamed).toMatchObject({ name: '계정계 v2', division: { code: 'COMMON' } })

    await req('post', `/systems/${a.id}/merge`, architect).send({ intoId: b.id }).expect(403)
    await req('post', `/systems/${a.id}/merge`, admin).send({ intoId: a.id }).expect(409)
    await req('post', `/systems/${a.id}/merge`, admin).send({ intoId: b.id }).expect(200)
    const list = (await req('get', '/systems', architect).expect(200)).body as Page
    expect(list.items.map((s) => s.id)).toEqual([b.id])
    const all = (await req('get', '/systems?includeInactive=true', admin).expect(200)).body as Page
    expect(all.items.find((s) => s.id === a.id)?.mergedInto?.id).toBe(b.id)

    const actions = (await ownerDb().auditEntry.findMany({ where: { targetType: 'system' } })).map(
      (e) => e.action,
    )
    expect(actions).toEqual(expect.arrayContaining(['system.created', 'system.updated', 'system.merged']))
  })

  it('커널 담당자 변경은 감사에 남는다(ADR-0021)', async () => {
    const author = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const other = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const kernel = t.app.get(ArtifactKernel, { strict: false })
    const subject = await t.app.get<SubjectReader>(SUBJECT_READER, { strict: false }).load(author.id)
    if (!subject) throw new Error('주체 없음')
    const { code } = await kernel.create(subject, {
      type: 'REV',
      architectArea: null,
      divisionCodes: ['FIN'],
      title: '담당자 변경 시험',
      summary: '',
      body: {},
      bodySchema: 'test@1',
    })
    await kernel.transferOwner(subject, code, other.id)
    const row = await ownerDb().artifact.findUniqueOrThrow({ where: { code } })
    expect(row.ownerId).toBe(other.id)
    const audit = await ownerDb().auditEntry.findFirst({
      where: { action: 'artifact.owner_transferred', targetId: code },
    })
    expect(audit).toMatchObject({ before: { ownerId: author.id }, after: { ownerId: other.id } })
  })
})
