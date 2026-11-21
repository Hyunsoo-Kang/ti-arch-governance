import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

type Version = {
  code: string
  versionNo: number
  name: string
  statement: string
  scope: { kind: string; codes?: string[] }
  status: string
  etag: string
  editors: { id: string }[]
  related: { citation: string; relation: string }[]
  permissions: Record<string, boolean>
}

const fields = {
  statement: '새 시스템은 관리형 서비스를 먼저 검토한다.',
  rationale: '운영 부담을 줄인다.',
  implications: '예외는 ADR로 남긴다.',
}

describe('원칙 (002)', () => {
  let t: TestApp
  const call = (method: 'get' | 'post' | 'patch' | 'delete' | 'put', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const create = (user: TestUser, body: Record<string, unknown>) =>
    call('post', '/principles', user).send(body)
  const version = async (user: TestUser, code: string, versionNo = 1) =>
    (await call('get', `/principles/${code}/versions/${versionNo}`, user).expect(200)).body as Version
  const save = (user: TestUser, code: string, etag: string, body: Record<string, unknown>, versionNo = 1) =>
    call('patch', `/principles/${code}/versions/${versionNo}`, user).set('If-Match', etag).send(body)
  const listCodes = async (user: TestUser, query = '') =>
    (
      (await call('get', `/artifacts?type=PRN${query}`, user).expect(200)).body as {
        items: { code: string }[]
      }
    ).items.map((i) => i.code)

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  describe('작성 (US1)', () => {
    it('영역·부문 권한 안에서만 초안을 만들고 FR-015a 대상에게만 보인다', async () => {
      const finTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const finDa = await createUser({ grants: [{ role: 'architect', area: 'DA', division: 'FIN' }] })
      const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
      const delivery = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
      const commonDev = await createUser({ grants: [{ role: 'common_dev', division: 'FIN' }] })
      const scope = { kind: 'divisions', codes: ['FIN'] }

      const created = await create(finTa, { area: 'TA', name: '클라우드 우선', scope, ...fields }).expect(201)
      const code = (created.body as { code: string }).code
      expect(code).toMatch(/^PRN-TA-\d{4}$/)
      expect(await version(finTa, code)).toMatchObject({
        versionNo: 1,
        status: 'draft',
        name: '클라우드 우선',
        scope,
        editors: [{ id: finTa.id }],
        permissions: { edit: true, requestReview: true },
      })

      await create(finTa, { area: 'AA', name: 'x', scope, ...fields }).expect(403)
      await create(finTa, { area: 'TA', name: 'x', scope: { kind: 'divisions', codes: ['AIR'] } }).expect(403)
      await create(finTa, { area: 'TA', name: 'x', scope: { kind: 'common' } }).expect(403)
      for (const user of [sales, delivery, commonDev])
        await create(user, { area: 'TA', name: 'x', scope, ...fields }).expect(403)
      await create(finTa, { area: 'TA', name: 'x', scope: { kind: 'divisions', codes: [] } }).expect(400)
      await create(finTa, { area: 'TA', name: '가'.repeat(121), scope }).expect(400)

      await call('get', `/principles/${code}/versions/1`, sales).expect(404)
      await call('get', `/principles/${code}/versions/1`, delivery).expect(404)
      expect((await version(finDa, code)).permissions).toMatchObject({ edit: false })
      expect(await ownerDb().auditEntry.findMany({ where: { action: 'principle.created' } })).toMatchObject([
        { targetId: code, after: { area: 'TA', scope } },
      ])
    })

    it('같은 영역 아키텍트가 함께 고치고 편집자를 기록하며, 잠금이 다르면 409다', async () => {
      const kim = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const lee = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const code = (
        (
          await create(kim, {
            area: 'TA',
            name: '초안',
            scope: { kind: 'divisions', codes: ['FIN'] },
          }).expect(201)
        ).body as { code: string }
      ).code
      const v1 = await version(kim, code)
      expect(v1.statement).toBe('')

      const saved = (await save(lee, code, v1.etag, { statement: '이선배가 채운 서술' }).expect(200))
        .body as Version
      expect(saved).toMatchObject({
        statement: '이선배가 채운 서술',
        editors: [{ id: kim.id }, { id: lee.id }],
      })
      await save(kim, code, v1.etag, { statement: '늦은 저장' }).expect(409)
      await save(kim, code, saved.etag, { statement: '두 번째' }).expect(200)
      await save(kim, code, (await version(kim, code)).etag, { statement: '세 번째' }).expect(200)
      await save(lee, code, '"x"', { statement: '잘못된 잠금' }).expect(400)

      const edits = await ownerDb().auditEntry.findMany({ where: { action: 'principle.draft_edited' } })
      expect(edits.map((e) => e.actorId)).toEqual([lee.id])
      expect(await ownerDb().auditEntry.count({ where: { action: 'artifact.draft_edited' } })).toBe(0)
    })

    it('초안 범위를 넓히면 새 부문 아키텍트에게 보이고 좁히면 다시 안 보인다', async () => {
      const both = await createUser({
        grants: [
          { role: 'architect', area: 'TA', division: 'FIN' },
          { role: 'architect', area: 'TA', division: 'AIR' },
        ],
      })
      const air = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })
      const finOnly = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const code = (
        (
          await create(both, {
            area: 'TA',
            name: '범위',
            scope: { kind: 'divisions', codes: ['FIN'] },
          }).expect(201)
        ).body as { code: string }
      ).code
      expect(await listCodes(air)).toEqual([])

      let v = await version(both, code)
      await save(both, code, v.etag, { scope: { kind: 'divisions', codes: ['FIN', 'AIR'] } }).expect(200)
      expect(await listCodes(air)).toEqual([code])
      expect((await version(air, code)).permissions.edit).toBe(true)

      v = await version(finOnly, code)
      await save(finOnly, code, v.etag, { scope: { kind: 'divisions', codes: ['FIN'] } }).expect(403)
      v = await version(both, code)
      await save(both, code, v.etag, { scope: { kind: 'divisions', codes: ['FIN'] } }).expect(200)
      expect(await listCodes(air)).toEqual([])
      await call('get', `/principles/${code}/versions/1`, air).expect(404)
    })

    it('관련 원칙은 다른 원칙의 특정 버전만 연결하고, 본문으로 검색된다', async () => {
      const kim = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const scope = { kind: 'divisions', codes: ['FIN'] }
      const first = (
        (await create(kim, { area: 'TA', name: '첫 원칙', scope, ...fields }).expect(201)).body as {
          code: string
        }
      ).code
      const second = (
        (
          await create(kim, {
            area: 'TA',
            name: '둘째 원칙',
            scope,
            statement: '이벤트 기반 연동을 기본으로 한다',
            relatedCitations: [`${first}@v1`],
          }).expect(201)
        ).body as { code: string }
      ).code
      expect((await version(kim, second)).related).toMatchObject([
        { citation: `${first}@v1`, relation: 'relates' },
      ])
      const v = await version(kim, second)
      await save(kim, second, v.etag, { relatedCitations: [`${second}@v1`] }).expect(400)
      await save(kim, second, v.etag, { relatedCitations: ['ADR-0001@v1'] }).expect(400)
      await save(kim, second, v.etag, { relatedCitations: [] }).expect(200)
      expect((await version(kim, second)).related).toEqual([])
      expect(await listCodes(kim, '&q=이벤트')).toEqual([second])
    })
  })
})
