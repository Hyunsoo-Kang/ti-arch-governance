import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { principleV2Fields } from '../support/principle-fields.js'
import { createUser, type TestUser } from '../support/session.js'

type Version = {
  code: string
  versionNo: number
  name: string
  statement: string
  scope: { kind: string; codes?: string[] }
  status: string
  needsReview: boolean
  etag: string
  editors: { id: string }[]
  related: { citation: string; relation: string }[]
  permissions: Record<string, boolean>
}

const fields = principleV2Fields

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
  const codes = async (user: TestUser, query = '') =>
    (
      (await call('get', `/principles${query}`, user).expect(200)).body as { items: { code: string }[] }
    ).items.map((i) => i.code)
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

  describe('검토·승인 (US2)', () => {
    const ta = (division: 'FIN' | 'AIR' | 'LOG' = 'FIN') =>
      createUser({ grants: [{ role: 'architect', area: 'TA', division }] })
    const ready = async (author: TestUser, scope: object = { kind: 'divisions', codes: ['FIN'] }) =>
      (
        (await create(author, { area: 'TA', name: '검토 원칙', scope, ...fields }).expect(201)).body as {
          code: string
        }
      ).code
    const request = (user: TestUser, code: string, reviewerIds: string[], versionNo = 1) =>
      call('post', `/principles/${code}/versions/${versionNo}/review-request`, user).send({ reviewerIds })
    const decide = (user: TestUser, code: string, body: Record<string, unknown>, versionNo = 1) =>
      call('post', `/principles/${code}/versions/${versionNo}/decisions`, user).send(body)
    const openWork = (user: TestUser, kind: string) =>
      ownerDb().workItem.count({ where: { assigneeId: user.id, kind, doneAt: null } })

    it('검토 중인 초안을 폐기하면 열린 검토 요청이 철회로 닫히고 검토자 할 일도 끝난다', async () => {
      const kim = await ta()
      const lee = await ta()
      const code = await ready(kim)
      await request(kim, code, [lee.id]).expect(201)
      expect(await openWork(lee, 'principle_review')).toBe(1)

      await call('post', `/principles/${code}/deprecation-request`, kim)
        .send({ reason: '더 이상 필요 없는 원칙입니다' })
        .expect(204)

      const version = await ownerDb().artifactVersion.findFirstOrThrow({
        where: { artifact: { code }, versionNo: 1 },
        include: { reviews: true },
      })
      expect(version.status).toBe('draft')
      expect(version.reviews.map((r) => r.status)).toEqual(['withdrawn'])
      expect(await openWork(lee, 'principle_review')).toBe(0)
      // 닫힌 요청에 결정은 더 들어가지 않는다
      await decide(lee, code, { decision: 'approved' }).expect((res) =>
        expect(res.status).toBeGreaterThanOrEqual(400),
      )
    })

    it('지정 검토자 전원이 승인해야 승인되고 그때 영업에게 보인다', async () => {
      const kim = await ta()
      const lee = await ta()
      const park = await ta()
      const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
      const code = await ready(kim)

      const candidates = (
        await call('get', `/principles/${code}/versions/1/reviewer-candidates`, kim).expect(200)
      ).body as { userId: string }[]
      expect(candidates.map((c) => c.userId).sort()).toEqual([lee.id, park.id].sort())
      const requested = (await request(kim, code, [lee.id, park.id]).expect(201)).body as Version
      expect(requested.status).toBe('in_review')
      expect(await openWork(lee, 'principle_review')).toBe(1)

      await decide(kim, code, { decision: 'approve' }).expect(403)
      const half = (await decide(lee, code, { decision: 'approve', comment: '좋습니다' }).expect(200))
        .body as Version
      expect(half.status).toBe('in_review')
      expect(await openWork(lee, 'principle_review')).toBe(0)
      await call('get', `/principles/${code}/versions/1`, sales).expect(404)

      const done = (await decide(park, code, { decision: 'approve' }).expect(200)).body as Version
      expect(done.status).toBe('approved')
      expect((await version(sales, code)).status).toBe('approved')
      expect(
        await ownerDb().notification.count({ where: { recipientId: kim.id, kind: 'principle_approved' } }),
      ).toBe(1)
      const actions = (
        await ownerDb().auditEntry.findMany({ where: { targetId: code }, orderBy: { id: 'asc' } })
      ).map((a) => a.action)
      expect(actions).toEqual(
        expect.arrayContaining([
          'principle.review_requested',
          'principle.review_decided',
          'artifact.transitioned',
        ]),
      )
    })

    it('관리자는 역할 부여 없이도 쓰고, 자기가 쓴 것까지 검토자로 지정되어 승인한다(관리자는 모든 기능)', async () => {
      const admin = await createUser({ grants: [{ role: 'admin' }] })
      const kim = await ta()
      // 관리자가 직접 쓴 원칙: 어느 부문이든 범위로 고르고 검토를 요청한다
      const air = await ta('AIR')
      const own = await ready(admin, { kind: 'divisions', codes: ['AIR'] })
      expect((await request(admin, own, [air.id]).expect(201)).body).toMatchObject({ status: 'in_review' })
      // 아키텍트가 쓴 원칙: 관리자가 후보에 나오고, 지정되면 승인한다
      const code = await ready(kim)
      const candidates = (
        await call('get', `/principles/${code}/versions/1/reviewer-candidates`, kim).expect(200)
      ).body as { userId: string }[]
      expect(candidates.map((c) => c.userId)).toContain(admin.id)
      await request(kim, code, [admin.id]).expect(201)
      const done = (await decide(admin, code, { decision: 'approve' }).expect(200)).body as Version
      expect(done.status).toBe('approved')

      // 자기가 쓴 원칙: 후보에 자기가 나오고, 스스로 지정해 승인한다(아키텍트는 여전히 못 한다)
      const mine = await ready(admin)
      const self = (
        await call('get', `/principles/${mine}/versions/1/reviewer-candidates`, admin).expect(200)
      ).body as { userId: string }[]
      expect(self.map((c) => c.userId)).toContain(admin.id)
      await request(admin, mine, [admin.id]).expect(201)
      expect(((await decide(admin, mine, { decision: 'approve' }).expect(200)).body as Version).status).toBe(
        'approved',
      )
      const kims = await ready(kim)
      await request(kim, kims, [admin.id]).expect(201)
      await decide(kim, kims, { decision: 'approve' }).expect(403)
    })

    it('필수 항목·자격자·부문 덮개를 검사하고 커널로 직접 바꾸는 것은 막는다', async () => {
      const both = await createUser({
        grants: [
          { role: 'architect', area: 'TA', division: 'FIN' },
          { role: 'architect', area: 'TA', division: 'AIR' },
        ],
      })
      const lonely = await ta('LOG')
      const empty = (
        (
          await create(lonely, {
            area: 'TA',
            name: '빈 원칙',
            scope: { kind: 'divisions', codes: ['LOG'] },
          }).expect(201)
        ).body as { code: string }
      ).code
      const missing = await request(lonely, empty, [both.id]).expect(400)
      expect((missing.body as { errors: { field: string }[] }).errors.map((e) => e.field)).toEqual([
        'statement',
        'problem',
        'benefits',
        'dos',
        'checks',
        'impacts',
      ])
      const solo = await ready(lonely, { kind: 'divisions', codes: ['LOG'] })
      expect((await request(lonely, solo, [both.id]).expect(409)).body).toMatchObject({
        type: '/problems/no-reviewer',
      })

      const finOnly = await ta('FIN')
      const air = await ta('AIR')
      const wide = await ready(both, { kind: 'divisions', codes: ['FIN', 'AIR'] })
      await request(both, wide, [finOnly.id]).expect(400)
      await request(both, wide, [lonely.id]).expect(400)
      await request(both, wide, [finOnly.id, air.id]).expect(201)
      await request(both, wide, [finOnly.id, air.id]).expect(409)

      await call('post', `/artifacts/${wide}/deprecate`, both)
        .send({ reason: '커널로 직접 폐기 시도' })
        .expect(403)
    })

    it('1명 반려는 즉시 반려이고 고치면 작성 중으로 돌아가며 재요청은 승인을 초기화한다', async () => {
      const kim = await ta()
      const lee = await ta()
      const park = await ta()
      const code = await ready(kim)
      await request(kim, code, [lee.id, park.id]).expect(201)
      await decide(lee, code, { decision: 'approve' }).expect(200)
      await decide(park, code, { decision: 'reject', comment: '짧음' }).expect(400)
      const rejected = (
        await decide(park, code, { decision: 'reject', comment: '근거 문단에 출처가 필요합니다' }).expect(200)
      ).body as Version
      expect(rejected.status).toBe('rejected')
      expect(await openWork(kim, 'principle_rejected')).toBe(1)
      await decide(lee, code, { decision: 'approve' }).expect(409)

      let v = await version(kim, code)
      await save(kim, code, v.etag, { problem: '출처: 2026 운영 보고서' }).expect(200)
      v = await version(kim, code)
      expect(v.status).toBe('draft')
      const again = (await request(kim, code, [lee.id, park.id]).expect(201)).body as {
        reviewRequest: { reviewers: { decision: string }[] }
      }
      expect(again.reviewRequest.reviewers.map((r) => r.decision)).toEqual(['pending', 'pending'])
      expect(await openWork(kim, 'principle_rejected')).toBe(0)
    })

    it('검토 중에는 본문을 못 고치고 철회하면 초기화되며, 검토자를 더하거나 대기 중인 사람만 뺀다', async () => {
      const kim = await ta()
      const lee = await ta()
      const park = await ta()
      const choi = await ta()
      const code = await ready(kim)
      await request(kim, code, [lee.id]).expect(201)
      const v = await version(kim, code)
      await save(kim, code, v.etag, { problem: '검토 중 수정' }).expect(409)
      const tagged = await t
        .http()
        .patch(`/api/v1/artifacts/${code}/metadata`)
        .set('Origin', TEST_ORIGIN)
        .set('Cookie', kim.cookie)
        .set(
          'If-Match',
          ((await call('get', `/artifacts/${code}`, kim).expect(200)).body as { etag: string }).etag,
        )
        .send({ tags: ['cloud'] })
      expect(tagged.status).toBe(200)

      await call('post', `/principles/${code}/versions/1/review-request/reviewers`, kim)
        .send({ userIds: [park.id] })
        .expect(200)
      await decide(lee, code, { decision: 'approve' }).expect(200)
      await call('delete', `/principles/${code}/versions/1/review-request/reviewers/${lee.id}`, kim).expect(
        409,
      )
      await call('post', `/principles/${code}/versions/1/review-request/reviewers`, kim)
        .send({ userIds: [choi.id] })
        .expect(200)
      await call('delete', `/principles/${code}/versions/1/review-request/reviewers/${park.id}`, kim).expect(
        200,
      )
      expect(await openWork(park, 'principle_review')).toBe(0)

      await call('delete', `/principles/${code}/versions/1/review-request`, kim).expect(204)
      expect((await version(kim, code)).status).toBe('draft')
      expect(await openWork(choi, 'principle_review')).toBe(0)
      const again = (await request(kim, code, [lee.id]).expect(201)).body as {
        reviewRequest: { reviewers: { decision: string }[] }
      }
      expect(again.reviewRequest.reviewers).toMatchObject([{ decision: 'pending' }])
    })

    it('편집자는 검토자가 될 수 없고 해결 안 된 댓글은 확인을 받아 승인한다', async () => {
      const kim = await ta()
      const lee = await ta()
      const park = await ta()
      const code = await ready(kim)
      const v = await version(lee, code)
      await save(lee, code, v.etag, { problem: '이선배 보강' }).expect(200)
      const candidates = (
        await call('get', `/principles/${code}/versions/1/reviewer-candidates`, kim).expect(200)
      ).body as { userId: string }[]
      expect(candidates.map((c) => c.userId)).toEqual([park.id])
      await request(kim, code, [lee.id]).expect(400)
      await request(kim, code, [park.id]).expect(201)

      await call('post', `/artifacts/${code}/versions/1/comments`, park)
        .send({ body: '시사점 예시를 더해 주세요' })
        .expect(201)
      const blocked = await decide(park, code, { decision: 'approve' }).expect(409)
      expect(blocked.body).toMatchObject({ type: '/problems/unresolved-comments' })
      const approved = (
        await decide(park, code, { decision: 'approve', acknowledgeUnresolved: true }).expect(200)
      ).body as Version
      expect(approved.status).toBe('approved')
      await call('post', `/artifacts/${code}/versions/1/comments`, park)
        .send({ body: '승인 뒤 의견' })
        .expect(409)
    })

    it('검토자가 자격을 잃으면 빠지고, 남은 사람이 모두 승인했으면 승인되며 없으면 요청자에게 할 일이 간다', async () => {
      const admin = await createUser({ grants: [{ role: 'admin' }] })
      const kim = await ta()
      const lee = await ta()
      const park = await ta()
      const code = await ready(kim)
      await request(kim, code, [lee.id, park.id]).expect(201)
      await decide(lee, code, { decision: 'approve' }).expect(200)
      const parkRole = await ownerDb().roleAssignment.findFirstOrThrow({
        where: { userId: park.id, revokedAt: null },
      })
      await call('delete', `/users/${park.id}/roles/${parkRole.id}`, admin).expect(204)
      expect((await version(kim, code)).status).toBe('approved')

      const second = await ready(kim)
      await request(kim, second, [lee.id]).expect(201)
      const leeRole = await ownerDb().roleAssignment.findFirstOrThrow({
        where: { userId: lee.id, revokedAt: null },
      })
      await call('delete', `/users/${lee.id}/roles/${leeRole.id}`, admin).expect(204)
      expect((await version(kim, second)).status).toBe('in_review')
      expect(await openWork(kim, 'principle_reviewer_needed')).toBe(1)
    })
  })

  describe('조회·인용 (US3)', () => {
    const ta = (division: 'FIN' | 'AIR' = 'FIN') =>
      createUser({ grants: [{ role: 'architect', area: 'TA', division }] })
    const approved = async (
      author: TestUser,
      reviewer: TestUser,
      input: { name: string; scope?: object; statement?: string; area?: string },
    ) => {
      const code = (
        (
          await create(author, {
            area: input.area ?? 'TA',
            name: input.name,
            scope: input.scope ?? { kind: 'divisions', codes: ['FIN'] },
            ...fields,
            ...(input.statement ? { statement: input.statement } : {}),
          }).expect(201)
        ).body as { code: string }
      ).code
      await call('post', `/principles/${code}/versions/1/review-request`, author)
        .send({ reviewerIds: [reviewer.id] })
        .expect(201)
      await call('post', `/principles/${code}/versions/1/decisions`, reviewer)
        .send({ decision: 'approve' })
        .expect(200)
      return code
    }
    const codesOf = async (user: TestUser, query = '') =>
      (
        (await call('get', `/principles${query}`, user).expect(200)).body as { items: { code: string }[] }
      ).items
        .map((i) => i.code)
        .sort()

    it('영역·상태·부문·검색으로 거르고 권한 밖·초안은 영업에게 보이지 않는다', async () => {
      const kim = await ta()
      const lee = await ta()
      const air = await ta('AIR')
      const airPeer = await ta('AIR')
      const finSales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
      const logSales = await createUser({ grants: [{ role: 'sales', division: 'LOG' }] })
      const fin = await approved(kim, lee, { name: '금융 원칙', statement: '이벤트 기반 연동을 쓴다' })
      const airOnly = await approved(air, airPeer, {
        name: '항공 원칙',
        scope: { kind: 'divisions', codes: ['AIR'] },
      })
      const draft = (
        (
          await create(kim, {
            area: 'TA',
            name: '금융 초안',
            scope: { kind: 'divisions', codes: ['FIN'] },
          }).expect(201)
        ).body as { code: string }
      ).code

      expect(await codesOf(finSales)).toEqual([fin])
      expect(await codesOf(logSales)).toEqual([])
      expect(await codesOf(kim)).toEqual([fin, draft].sort())
      expect(await codesOf(kim, '?status=draft')).toEqual([draft])
      expect(await codesOf(kim, '?q=이벤트')).toEqual([fin])
      expect(await codesOf(air, '?division=AIR')).toEqual([airOnly])
      expect(await codesOf(kim, '?area=AA')).toEqual([])
      await call('get', `/principles/${draft}`, finSales).expect(404)
      await call('get', `/principles/${airOnly}`, finSales).expect(404)
      const hits = (await call('get', '/search?q=금융', kim).expect(200)).body as {
        code: string
        href: string
      }[]
      expect(hits.find((h) => h.code === fin)?.href).toBe(`/principles/${fin}`)
      expect(
        ((await call('get', '/search?q=금융 초안', finSales).expect(200)).body as unknown[]).length,
      ).toBe(0)
    })

    it('상세는 버전 이력·승인자·참조를 주고, 이전 버전 주소는 최신 승인 버전을 알려 준다', async () => {
      const kim = await ta()
      const lee = await ta()
      const base = await approved(kim, lee, { name: '기준 원칙' })
      const child = (
        (
          await create(kim, {
            area: 'TA',
            name: '참조하는 원칙',
            scope: { kind: 'divisions', codes: ['FIN'] },
            ...fields,
            relatedCitations: [`${base}@v1`],
          }).expect(201)
        ).body as { code: string }
      ).code

      const detail = (await call('get', `/principles/${base}`, kim).expect(200)).body as {
        current: { versionNo: number; status: string }
        versions: { versionNo: number; approvedBy: { id: string }[] }[]
        referencedBy: { citation: string }[]
        etag: string
      }
      expect(detail.current).toMatchObject({ versionNo: 1, status: 'approved' })
      expect(detail.versions).toMatchObject([{ versionNo: 1, approvedBy: [{ id: lee.id }] }])
      expect(detail.referencedBy.map((l) => l.citation)).toEqual([`${child}@v1`])

      const finSales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
      const salesView = (await call('get', `/principles/${base}`, finSales).expect(200)).body as {
        referencedBy: { citation: string; accessible: boolean; title: string | null }[]
      }
      expect(salesView.referencedBy).toMatchObject([{ accessible: false, title: null }])
      expect(
        ((await version(kim, base)) as Version & { latestApprovedVersionNo: number }).latestApprovedVersionNo,
      ).toBe(1)
    })
  })

  describe('개정·폐기·대체 (US4)', () => {
    const ta = (division: 'FIN' | 'AIR' = 'FIN') =>
      createUser({ grants: [{ role: 'architect', area: 'TA', division }] })
    const approve = async (author: TestUser, reviewer: TestUser, code: string, versionNo = 1) => {
      await call('post', `/principles/${code}/versions/${versionNo}/review-request`, author)
        .send({ reviewerIds: [reviewer.id] })
        .expect(201)
      await call('post', `/principles/${code}/versions/${versionNo}/decisions`, reviewer)
        .send({ decision: 'approve' })
        .expect(200)
    }
    const approved = async (author: TestUser, reviewer: TestUser, name = '원칙') => {
      const code = (
        (
          await create(author, {
            area: 'TA',
            name,
            scope: { kind: 'divisions', codes: ['FIN'] },
            ...fields,
          }).expect(201)
        ).body as { code: string }
      ).code
      await approve(author, reviewer, code)
      return code
    }

    it('개정 초안은 하나뿐이고 승인되면 이전 버전은 대체되며 참조하던 산출물에 재검토가 붙는다', async () => {
      const kim = await ta()
      const lee = await ta()
      const owner = await ta()
      const code = await approved(kim, lee)
      const ref = (
        (
          await create(owner, {
            area: 'TA',
            name: '참조 원칙',
            scope: { kind: 'divisions', codes: ['FIN'] },
            ...fields,
            relatedCitations: [`${code}@v1`],
          }).expect(201)
        ).body as { code: string }
      ).code
      await approve(owner, lee, ref)

      const first = await call('post', `/principles/${code}/revisions`, kim).expect(201)
      expect(first.body).toMatchObject({ versionNo: 2, status: 'draft', statement: fields.statement })
      const again = await call('post', `/principles/${code}/revisions`, lee).expect(200)
      expect(again.body).toMatchObject({ versionNo: 2 })
      expect((await version(kim, code, 1)).status).toBe('approved')

      const v2 = await version(kim, code, 2)
      await save(kim, code, v2.etag, { statement: '개정한 서술' }, 2).expect(200)
      await approve(kim, lee, code, 2)
      expect((await version(kim, code, 1)).status).toBe('superseded')
      expect((await version(owner, ref, 1)).needsReview).toBe(true)
      expect(
        await ownerDb().workItem.count({
          where: { assigneeId: owner.id, kind: 'needs_review', doneAt: null },
        }),
      ).toBe(1)
      const refs = await ownerDb().artifactReference.findMany({ where: { to: { code } } })
      expect(refs.map((r) => r.toVersionNo)).toEqual([1])
    })

    it('승인본 폐기는 전원 승인을 거치고 대체 원칙을 남기며, 새 참조를 막고 기존 참조에 재검토를 붙인다', async () => {
      const kim = await ta()
      const lee = await ta()
      const park = await ta()
      const code = await approved(kim, lee, '폐기할 원칙')
      const replacement = await approved(kim, lee, '대체 원칙')
      const ref = (
        (
          await create(park, {
            area: 'TA',
            name: '참조 원칙',
            scope: { kind: 'divisions', codes: ['FIN'] },
            ...fields,
            relatedCitations: [`${code}@v1`],
          }).expect(201)
        ).body as { code: string }
      ).code

      const deprecate = (user: TestUser, body: Record<string, unknown>) =>
        call('post', `/principles/${code}/deprecation-request`, user).send(body)
      await deprecate(kim, { reason: '짧음', reviewerIds: [lee.id] }).expect(400)
      await deprecate(kim, {
        reason: '대체 원칙으로 통합합니다',
        replacementCode: code,
        reviewerIds: [lee.id],
      }).expect(400)
      await deprecate(kim, { reason: '대체 원칙으로 통합합니다', replacementCode: replacement }).expect(400)
      await deprecate(kim, {
        reason: '대체 원칙으로 통합합니다',
        replacementCode: replacement,
        reviewerIds: [lee.id],
      }).expect(201)
      await call('post', `/principles/${code}/versions/1/decisions`, kim)
        .send({ decision: 'approve' })
        .expect(403)
      await call('post', `/principles/${code}/versions/1/decisions`, lee)
        .send({ decision: 'approve' })
        .expect(200)

      const detail = (await call('get', `/principles/${code}`, kim).expect(200)).body as {
        lifecycle: string
        replacedBy: string
        current: { status: string }
      }
      expect(detail).toMatchObject({
        lifecycle: 'deprecated',
        replacedBy: replacement,
        current: { status: 'deprecated' },
      })
      await create(park, {
        area: 'TA',
        name: '새 참조 시도',
        scope: { kind: 'divisions', codes: ['FIN'] },
        relatedCitations: [`${code}@v1`],
      }).expect(409)
      expect(
        (await ownerDb().artifactReference.findMany({ where: { to: { code } } })).map((r) => r.needsReview),
      ).toEqual([true])
      const v = await version(park, ref)
      await call('post', `/principles/${ref}/versions/1/review-request`, park)
        .set('If-Match', v.etag)
        .send({ reviewerIds: [lee.id] })
        .expect(201)
      await call('post', `/principles/${ref}/versions/1/decisions`, lee)
        .send({ decision: 'approve' })
        .expect(409)
      expect(await codes(kim)).not.toContain(code)
      expect(await codes(kim, '?includeDeprecated=true')).toContain(code)
      expect(
        await ownerDb().auditEntry.findMany({
          where: { action: 'principle.deprecation_requested', targetId: code },
        }),
      ).toMatchObject([{ after: { reason: '대체 원칙으로 통합합니다', replacementCode: replacement } }])
    })

    it('승인된 적 없는 초안은 검토 없이 바로 폐기한다', async () => {
      const kim = await ta()
      const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
      const code = (
        (
          await create(kim, {
            area: 'TA',
            name: '버릴 초안',
            scope: { kind: 'divisions', codes: ['FIN'] },
          }).expect(201)
        ).body as { code: string }
      ).code
      await call('post', `/principles/${code}/deprecation-request`, sales)
        .send({ reason: '필요 없는 초안입니다' })
        .expect(404)
      await call('post', `/principles/${code}/deprecation-request`, kim)
        .send({ reason: '필요 없는 초안입니다' })
        .expect(204)
      expect(
        ((await call('get', `/principles/${code}`, kim).expect(200)).body as { lifecycle: string }).lifecycle,
      ).toBe('deprecated')
    })
  })

  describe('카탈로그·반출 (US5)', () => {
    const architectOf = (area: 'AA' | 'TA' | 'DA', division: 'FIN' | 'AIR' | 'COMMON' = 'FIN') =>
      createUser({ grants: [{ role: 'architect', area, division }] })
    const approvedIn = async (
      author: TestUser,
      reviewer: TestUser,
      area: string,
      name: string,
      scope: object = { kind: 'divisions', codes: ['FIN'] },
    ) => {
      const code = (
        (await create(author, { area, name, scope, ...fields }).expect(201)).body as { code: string }
      ).code
      await call('post', `/principles/${code}/versions/1/review-request`, author)
        .send({ reviewerIds: [reviewer.id] })
        .expect(201)
      await call('post', `/principles/${code}/versions/1/decisions`, reviewer)
        .send({ decision: 'approve' })
        .expect(200)
      return code
    }
    const catalog = async (user: TestUser, query = '') =>
      (
        (await call('get', `/principles/catalog${query}`, user).expect(200)).body as {
          area: string
          principles: { code: string }[]
        }[]
      ).map((a) => [a.area, a.principles.map((p) => p.code)] as const)

    it('영역별로 승인 순서대로 묶고 아키텍트가 순서를 바꾸며 이동은 감사에 남는다', async () => {
      const ta1 = await architectOf('TA')
      const ta2 = await architectOf('TA')
      const aa1 = await architectOf('AA', 'COMMON')
      const aa2 = await architectOf('AA', 'COMMON')
      const t1 = await approvedIn(ta1, ta2, 'TA', '첫 TA')
      const t2 = await approvedIn(ta1, ta2, 'TA', '둘째 TA')
      const t3 = await approvedIn(ta1, ta2, 'TA', '셋째 TA')
      const a1 = await approvedIn(aa1, aa2, 'AA', 'AA 원칙', { kind: 'common' })
      expect(await catalog(ta1)).toEqual([
        ['AA', [a1]],
        ['TA', [t1, t2, t3]],
        ['DA', []],
      ])

      await call('post', '/principles/catalog/moves', ta1).send({ code: t3, after: null }).expect(204)
      await call('post', '/principles/catalog/moves', ta1).send({ code: t2, after: t3 }).expect(204)
      expect((await catalog(ta1))[1]).toEqual(['TA', [t3, t2, t1]])
      await call('post', '/principles/catalog/moves', aa1).send({ code: t2, after: null }).expect(403)
      await call('post', '/principles/catalog/moves', ta1).send({ code: t2, after: a1 }).expect(400)
      expect(
        await ownerDb().auditEntry.findMany({ where: { action: 'principle.catalog_moved', targetId: t2 } }),
      ).toMatchObject([{ before: { before: t1, after: null }, after: { before: t3, after: t1 } }])

      const sales = await createUser({ grants: [{ role: 'sales', division: 'AIR' }] })
      expect(await catalog(sales)).toEqual([
        ['AA', [a1]],
        ['TA', []],
        ['DA', []],
      ])
      expect((await catalog(ta1, '?division=AIR'))[1]).toEqual(['TA', []])
    })

    it('반출은 아키텍트·관리자만 하고 반출자·범위가 감사에 남는다', async () => {
      const ta1 = await architectOf('TA')
      const ta2 = await architectOf('TA')
      const admin = await createUser({ grants: [{ role: 'admin' }] })
      const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
      const delivery = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
      const code = await approvedIn(ta1, ta2, 'TA', '반출 원칙')

      const exported = (await call('post', '/principles/exports', ta1).send({}).expect(201)).body as {
        exportId: string
        exporter: { id: string }
        entries: { citation: string }[]
      }
      expect(exported).toMatchObject({ exporter: { id: ta1.id }, entries: [{ citation: `${code}@v1` }] })
      await call('post', '/principles/exports', admin).send({ code }).expect(201)
      await call('post', '/principles/exports', sales).send({}).expect(403)
      await call('post', '/principles/exports', delivery).send({ code }).expect(403)
      expect(
        await ownerDb().auditEntry.findMany({
          where: { action: 'principle.exported' },
          orderBy: { id: 'asc' },
        }),
      ).toMatchObject([
        { actorId: ta1.id, targetId: exported.exportId, after: { citations: [`${code}@v1`] } },
        { actorId: admin.id, after: { scope: { principleCode: code } } },
      ])
    })

    it('읽을 수 있으면 반출: 다른 부문 아키텍트도 읽는 원칙은 반출하고, 못 읽는 원칙은 반출하지 못한다(2026-12-07)', async () => {
      const ta1 = await architectOf('TA')
      const ta2 = await architectOf('TA')
      const commonTa1 = await architectOf('TA', 'COMMON')
      const commonTa2 = await architectOf('TA', 'COMMON')
      const airArchitect = await architectOf('AA', 'AIR')
      const airDelivery = await createUser({ grants: [{ role: 'delivery', division: 'AIR' }] })
      const finOnly = await approvedIn(ta1, ta2, 'TA', 'FIN 원칙')
      const common = await approvedIn(commonTa1, commonTa2, 'TA', '공통 원칙', { kind: 'common' })

      expect((await version(airArchitect, common)).permissions.export).toBe(true)
      const one = (await call('post', '/principles/exports', airArchitect).send({ code: common }).expect(201))
        .body as { entries: { citation: string }[] }
      expect(one.entries.map((e) => e.citation)).toEqual([`${common}@v1`])
      const all = (await call('post', '/principles/exports', airArchitect).send({}).expect(201)).body as {
        entries: { citation: string }[]
      }
      expect(all.entries.map((e) => e.citation)).toEqual([`${common}@v1`])

      await call('post', '/principles/exports', airArchitect).send({ code: finOnly }).expect(404)
      expect((await version(airDelivery, common)).permissions.export).toBe(false)
      await call('post', '/principles/exports', airDelivery).send({ code: common }).expect(403)
    })
  })

  describe('할 일·알림 (US6)', () => {
    const ta = () => createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const open = (user: TestUser, kind: string) =>
      ownerDb().workItem.count({ where: { assigneeId: user.id, kind, doneAt: null } })
    const notes = (user: TestUser, kind: string) =>
      ownerDb().notification.count({ where: { recipientId: user.id, kind } })

    it('검토 요청·반려·재요청과 댓글에 따라 할 일과 알림이 생기고 사라진다(research P12)', async () => {
      const kim = await ta()
      const lee = await ta()
      const park = await ta()
      const code = (
        (
          await create(kim, {
            area: 'TA',
            name: '할 일 원칙',
            scope: { kind: 'divisions', codes: ['FIN'] },
            ...fields,
          }).expect(201)
        ).body as { code: string }
      ).code
      await call('post', `/principles/${code}/versions/1/review-request`, kim)
        .send({ reviewerIds: [lee.id, park.id] })
        .expect(201)
      expect([await open(lee, 'principle_review'), await open(park, 'principle_review')]).toEqual([1, 1])
      const item = await ownerDb().notification.findFirstOrThrow({
        where: { recipientId: lee.id, kind: 'principle_review' },
      })
      expect(item.link).toBe(`/principles/${code}`)

      await call('post', `/artifacts/${code}/versions/1/comments`, lee)
        .send({ body: '의견입니다' })
        .expect(201)
      expect([
        await notes(kim, 'comment_added'),
        await notes(park, 'comment_added'),
        await notes(lee, 'comment_added'),
      ]).toEqual([1, 1, 0])

      await call('post', `/principles/${code}/versions/1/decisions`, lee)
        .send({ decision: 'reject', comment: '근거를 더 보강해 주세요' })
        .expect(200)
      expect([await open(lee, 'principle_review'), await open(park, 'principle_review')]).toEqual([0, 0])
      expect(await open(kim, 'principle_rejected')).toBe(1)

      await call('post', `/principles/${code}/versions/1/review-request`, kim)
        .send({ reviewerIds: [park.id] })
        .expect(201)
      expect(await open(kim, 'principle_rejected')).toBe(0)
      await call('post', `/principles/${code}/versions/1/decisions`, park)
        .send({ decision: 'approve', acknowledgeUnresolved: true })
        .expect(200)
      expect(await open(park, 'principle_review')).toBe(0)
      expect(await notes(kim, 'principle_approved')).toBe(1)
    })
  })

  describe('목록 페이지 (페이지네이션)', () => {
    it('번호 페이지로 나누고 전체 건수를 주며 범위 밖 페이지는 마지막 페이지로 맞춘다', async () => {
      const kim = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      for (const name of ['하나', '둘', '셋'])
        await create(kim, { area: 'TA', name, scope: { kind: 'divisions', codes: ['FIN'] } }).expect(201)
      const page = async (query: string) =>
        (await call('get', `/principles${query}`, kim).expect(200)).body as {
          items: { name: string }[]
          total: number
          page: number
          limit: number
        }
      expect(await page('?limit=2')).toMatchObject({
        total: 3,
        page: 1,
        limit: 2,
        items: [{ name: '셋' }, { name: '둘' }],
      })
      expect(await page('?limit=2&page=2')).toMatchObject({ page: 2, items: [{ name: '하나' }] })
      expect(await page('?limit=2&page=99')).toMatchObject({ page: 2, items: [{ name: '하나' }] })
      await call('get', '/principles?page=0', kim).expect(400)
    })
  })
})
