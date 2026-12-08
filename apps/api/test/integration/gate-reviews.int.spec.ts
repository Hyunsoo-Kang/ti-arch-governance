import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_CRON_SECRET, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'
import { principleV2Rest } from '../support/principle-fields.js'

type Item = {
  no: number
  question: string
  required: boolean
  evidenceRequired: boolean
  groundChanged?: boolean
}
type Version = {
  code: string
  versionNo: number
  status: string
  title: string
  etag: string
  editable: boolean
  body: {
    summary: string
    answers: { itemNo: number; answer: string | null; note: string; evidence: unknown[] }[]
  }
  checklist: { versionNo: number; items: Item[] }
  needsReviewSince: string | null
  needsReviewCauses: string[]
  approvalLine: { stages: { order: number; name: string }[] }
}
type Progress = {
  code: string
  status: string
  result: string | null
  needsReview: boolean
  currentStage: number | null
  stageCount: number
  stages: { order: number; decision: string; reviewer: { id: string } | null; comment?: string | null }[]
  findingCounts: { open: { high: number; medium: number; low: number }; total: number }
}

describe('아키텍처 리뷰 (005)', () => {
  let t: TestApp
  let admin: TestUser
  let finTA: TestUser
  let finTA2: TestUser
  let finAA: TestUser
  let delivery: TestUser
  let sales: TestUser
  let airDelivery: TestUser
  let systemId: string
  const gates: Record<string, string> = {}

  const call = (method: 'get' | 'post' | 'patch' | 'put' | 'delete', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const version = async (user: TestUser, code: string, versionNo = 1) =>
    (await call('get', `/reviews/${code}/versions/${versionNo}`, user).expect(200)).body as Version

  async function gate(name: string, items: Partial<Item>[]) {
    const { id } = (await call('post', '/review-gates', admin).send({ name }).expect(201)).body as {
      id: string
    }
    await call('post', `/review-gates/${id}/checklist`, admin)
      .send({
        items: items.map((i, n) => ({
          question: `${name} 질문 ${n + 1}`,
          required: true,
          evidenceRequired: false,
          ...i,
        })),
      })
      .expect(201)
    await call('post', `/review-gates/${id}/approval-line`, admin)
      .send({
        stages: [
          { name: 'TA 검토', area: 'TA' },
          { name: '최종 승인', area: null },
        ],
      })
      .expect(201)
    gates[name] = id
  }

  async function create(
    user: TestUser,
    gateName = '착수',
    cycle: Record<string, unknown> = { newCycle: { name: '2027 1차' } },
  ) {
    return (
      (
        await call('post', '/reviews', user)
          .send({ systemId, gateId: gates[gateName], ...cycle })
          .expect(201)
      ).body as {
        code: string
      }
    ).code
  }

  /** 응답을 모두 채워 결재를 요청할 수 있게 만든다 */
  async function fill(
    user: TestUser,
    code: string,
    versionNo = 1,
    extra: Record<string, unknown> = {},
    status = 200,
  ) {
    const v = await version(user, code, versionNo)
    return call('put', `/reviews/${code}/versions/${versionNo}`, user)
      .set('If-Match', v.etag)
      .send({
        title: v.title,
        summary: '주문 이벤트를 스트리밍으로 처리한다',
        technologyIds: [],
        links: [{ name: '설계서', url: 'https://wiki.example.com/design' }],
        answers: v.checklist.items.map((i) => ({
          itemNo: i.no,
          answer: 'met',
          note: '',
          evidence: i.evidenceRequired ? [{ name: '증빙', url: 'https://wiki.example.com/e' }] : [],
        })),
        grounds: [],
        ...extra,
      })
      .expect(status)
  }

  const request = (code: string, by: TestUser, stages = [finTA, finAA], versionNo = 1) =>
    call('post', `/reviews/${code}/versions/${versionNo}/review-request`, by).send({
      stages: stages.map((u, i) => ({ order: i + 1, userId: u.id })),
    })
  const decide = (code: string, by: TestUser, body: Record<string, unknown>, versionNo = 1) =>
    call('post', `/reviews/${code}/versions/${versionNo}/decisions`, by).send({
      acknowledgeUnresolved: true,
      ...body,
    })
  const detail = async (user: TestUser, code: string) =>
    (await call('get', `/reviews/${code}`, user).expect(200)).body as Progress & {
      kind: string
      version?: Version
    }
  const openItems = (assigneeId: string, kind: string) =>
    ownerDb().workItem.count({ where: { assigneeId, kind, doneAt: null } })

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(async () => {
    await resetDatabase()
    admin = await createUser({ grants: [{ role: 'admin' }] })
    finTA = await createUser({
      name: '금융 TA',
      grants: [{ role: 'architect', division: 'FIN', area: 'TA' }],
    })
    finTA2 = await createUser({
      name: '금융 TA2',
      grants: [{ role: 'architect', division: 'FIN', area: 'TA' }],
    })
    finAA = await createUser({
      name: '금융 AA',
      grants: [{ role: 'architect', division: 'FIN', area: 'AA' }],
    })
    delivery = await createUser({ name: '금융 수행', grants: [{ role: 'delivery', division: 'FIN' }] })
    sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
    airDelivery = await createUser({ grants: [{ role: 'delivery', division: 'AIR' }] })
    await gate('착수', [{}, { evidenceRequired: true }])
    await gate('설계', [{}])
    await gate('오픈 전', [{}])
    systemId = (
      (
        await call('post', '/systems', delivery)
          .send({ name: '차세대 여신', divisionCode: 'FIN' })
          .expect(201)
      ).body as {
        id: string
      }
    ).id
  })

  describe('US1 리뷰 요청', () => {
    it('수행팀이 새 회차로 리뷰를 만들면 REV 코드와 게이트 체크리스트가 붙고, 같은 회차·게이트는 다시 만들 수 없다', async () => {
      const code = await create(delivery)
      expect(code).toMatch(/^REV-\d{4}$/)
      const v = await version(delivery, code)
      expect(v.title).toBe('차세대 여신 · 착수')
      expect(v.checklist.items).toHaveLength(2)
      expect(v.body.answers.map((a) => a.answer)).toEqual([null, null])
      expect(v.approvalLine.stages.map((s) => s.name)).toEqual(['TA 검토', '최종 승인'])
      const cycles = (await call('get', `/systems/${systemId}/review-cycles`, delivery).expect(200)).body as {
        id: string
      }[]
      const res = await call('post', '/reviews', delivery)
        .send({ systemId, gateId: gates['착수'], cycleId: cycles[0]?.id })
        .expect(409)
      expect(res.body).toMatchObject({ code })
    })

    it('다른 부문 수행팀·영업은 만들 수 없고, 종료된 회차에는 새 리뷰가 안 된다', async () => {
      await call('post', '/reviews', airDelivery)
        .send({ systemId, gateId: gates['착수'], newCycle: { name: 'x' } })
        .expect(403)
      await call('post', '/reviews', sales)
        .send({ systemId, gateId: gates['착수'], newCycle: { name: 'x' } })
        .expect(403)
      await create(delivery)
      const [cycle] = (await call('get', `/systems/${systemId}/review-cycles`, delivery).expect(200))
        .body as { id: string }[]
      await call('patch', `/review-cycles/${cycle?.id}`, delivery).send({ status: 'closed' }).expect(403)
      await call('patch', `/review-cycles/${cycle?.id}`, finTA).send({ status: 'closed' }).expect(200)
      await call('post', '/reviews', delivery)
        .send({ systemId, gateId: gates['설계'], cycleId: cycle?.id })
        .expect(400)
    })

    it('회차는 그 부문 사용자만 보고, 영업은 결재 요청 이후 리뷰가 있는 회차만 본다', async () => {
      const code = await create(delivery)
      await call('get', `/systems/${systemId}/review-cycles`, airDelivery).expect(403)
      expect((await call('get', `/systems/${systemId}/review-cycles`, sales).expect(200)).body).toEqual([])
      await fill(delivery, code)
      await request(code, delivery).expect(204)
      expect((await call('get', `/systems/${systemId}/review-cycles`, sales).expect(200)).body).toHaveLength(
        1,
      )
    })

    it('초안 저장은 If-Match가 다르면 충돌이고, 응답 항목이 체크리스트와 다르면 거부한다', async () => {
      const code = await create(delivery)
      const v = await version(delivery, code)
      await fill(delivery, code)
      await call('put', `/reviews/${code}/versions/1`, delivery)
        .set('If-Match', v.etag)
        .send({ title: 'x', summary: '', technologyIds: [], links: [], answers: [], grounds: [] })
        .expect(409)
      const fresh = await version(delivery, code)
      await call('put', `/reviews/${code}/versions/1`, delivery)
        .set('If-Match', fresh.etag)
        .send({ title: 'x', summary: '', technologyIds: [], links: [], answers: [], grounds: [] })
        .expect(400)
    })
  })

  describe('US2 체크리스트·사전 검사', () => {
    it('필수 미응답·설명 없는 미충족·증빙 없는 충족을 막고, 모두 채우면 통과한다', async () => {
      const code = await create(delivery)
      type Readiness = { problems: { code: string }[] }
      let r = (await call('get', `/reviews/${code}/readiness`, delivery).expect(200)).body as Readiness
      expect(r.problems.map((p) => p.code)).toEqual(['summary-empty', 'required-unanswered'])
      const v = await version(delivery, code)
      await call('put', `/reviews/${code}/versions/1`, delivery)
        .set('If-Match', v.etag)
        .send({
          title: v.title,
          summary: '요약',
          technologyIds: [],
          links: [],
          answers: [
            { itemNo: 1, answer: 'unmet', note: '', evidence: [] },
            { itemNo: 2, answer: 'met', note: '', evidence: [] },
          ],
          grounds: [],
        })
        .expect(200)
      r = (await call('get', `/reviews/${code}/readiness`, delivery).expect(200)).body as Readiness
      expect(r.problems.map((p) => p.code)).toEqual(['note-missing', 'evidence-missing'])
      expect((await request(code, delivery).expect(422)).body).toMatchObject({
        type: expect.stringContaining('not-ready') as string,
      })
      await fill(delivery, code)
      r = (await call('get', `/reviews/${code}/readiness`, delivery).expect(200)).body as Readiness
      expect(r.problems).toEqual([])
    })
  })

  describe('US3 단계별 순차 결재', () => {
    it('1단계가 승인해야 2단계 차례가 오고, 마지막 단계가 결과를 정한다', async () => {
      const code = await create(delivery)
      await fill(delivery, code)
      const candidates = (
        await call('get', `/reviews/${code}/versions/1/stage-candidates`, delivery).expect(200)
      ).body as {
        order: number
        candidates: { id: string }[]
      }[]
      // 관리자는 모든 부문·영역 아키텍트로 함께 센다(관리자는 모든 기능)
      expect(candidates[0]?.candidates.map((c) => c.id).sort()).toEqual(
        [finTA.id, finTA2.id, admin.id].sort(),
      )
      expect(candidates[1]?.candidates.map((c) => c.id)).toContain(finAA.id)
      await request(code, delivery, [finTA, finTA]).expect(422)
      await request(code, delivery, [finAA, finTA]).expect(422)
      await request(code, delivery).expect(204)
      expect(await openItems(finTA.id, 'rev_stage_turn')).toBe(1)
      expect(await openItems(finAA.id, 'rev_stage_turn')).toBe(0)

      await decide(code, finAA, { decision: 'approve', result: 'pass' }).expect(409)
      await decide(code, finTA, { decision: 'approve' }).expect(204)
      expect(await openItems(finAA.id, 'rev_stage_turn')).toBe(1)
      let d = await detail(delivery, code)
      expect(d.currentStage).toBe(2)
      expect(d.stages.map((s) => s.decision)).toEqual(['approved', 'pending'])

      await decide(code, finAA, { decision: 'approve' }).expect(422)
      await decide(code, finAA, { decision: 'approve', result: 'conditional' }).expect(422)
      await decide(code, finAA, { decision: 'approve', result: 'pass' }).expect(204)
      d = await detail(delivery, code)
      expect(d.status).toBe('approved')
      expect(d.result).toBe('pass')
      const audit = await ownerDb().auditEntry.findMany({
        where: { targetId: code },
        select: { action: true },
      })
      expect(audit.map((a) => a.action)).toEqual(
        expect.arrayContaining(['rev.review_requested', 'rev.review_decided', 'rev.result_recorded']),
      )
    })

    it('어느 단계든 반려하면 요청자에게 돌아가고, 다시 요청하면 1단계부터 시작한다', async () => {
      const code = await create(delivery)
      await fill(delivery, code)
      await request(code, delivery).expect(204)
      await decide(code, finTA, { decision: 'approve' }).expect(204)
      await decide(code, finAA, { decision: 'reject', comment: '연계 설계가 빠졌습니다' }).expect(204)
      const rejected = await detail(delivery, code)
      expect(rejected.status).toBe('rejected')
      expect(rejected.stages.map((s) => s.comment)).toEqual([null, '연계 설계가 빠졌습니다'])
      expect(await openItems(delivery.id, 'rev_rejected')).toBe(1)
      await fill(delivery, code)
      await request(code, delivery).expect(204)
      const d = await detail(delivery, code)
      expect(d.stages.map((s) => s.decision)).toEqual(['pending', 'waiting'])
      await decide(code, finAA, { decision: 'approve', result: 'pass' }).expect(409)
    })

    it('앞 게이트가 통과되지 않으면 다음 게이트 리뷰는 만들 수 있지만 결재 요청은 막힌다', async () => {
      const first = await create(delivery)
      const [cycle] = (await call('get', `/systems/${systemId}/review-cycles`, delivery).expect(200))
        .body as { id: string }[]
      const second = await create(delivery, '설계', { cycleId: cycle?.id })
      await fill(delivery, second)
      const res = await request(second, delivery).expect(422)
      expect(JSON.stringify(res.body)).toContain('previous-gate')
      await fill(delivery, first)
      await request(first, delivery).expect(204)
      await decide(first, finTA, { decision: 'approve' }).expect(204)
      await decide(first, finAA, { decision: 'approve', result: 'pass' }).expect(204)
      await request(second, delivery).expect(204)
      const status = (await call('get', `/review-cycles/${cycle?.id}/gates`, delivery).expect(200)).body as {
        state: string
      }[]
      expect(status.map((s) => s.state)).toEqual(['pass', 'in_review', 'not_requested'])
    })

    it('차례 전 단계 결재자는 바꿀 수 있고, 결재자가 자격을 잃으면 재지정 필요 할 일이 생긴다', async () => {
      const code = await create(delivery)
      await fill(delivery, code)
      await request(code, delivery).expect(204)
      const other = await createUser({ grants: [{ role: 'architect', division: 'FIN', area: 'DA' }] })
      await call('put', `/reviews/${code}/versions/1/stages/2/reviewer`, delivery)
        .send({ userId: other.id })
        .expect(204)
      await call('put', `/reviews/${code}/versions/1/stages/1/reviewer`, delivery)
        .send({ userId: finTA2.id })
        .expect(409)
      await ownerDb().roleAssignment.updateMany({
        where: { userId: finTA.id },
        data: { revokedAt: new Date(), revokedBy: admin.id },
      })
      await decide(code, finTA, { decision: 'approve' }).expect(409)
      await call('put', `/reviews/${code}/versions/1/stages/1/reviewer`, delivery)
        .send({ userId: finTA2.id })
        .expect(204)
      await decide(code, finTA2, { decision: 'approve' }).expect(204)
      expect((await detail(delivery, code)).currentStage).toBe(2)
    })
  })

  describe('US4 지적사항', () => {
    it('조건부 통과 후 지적사항이 모두 닫히면 자동으로 통과가 된다', async () => {
      const code = await create(delivery)
      await fill(delivery, code)
      await request(code, delivery).expect(204)
      await call('post', `/reviews/${code}/findings`, finTA)
        .send({ title: '캐시 이중화', severity: 'high', assigneeId: delivery.id })
        .expect(201)
      await call('post', `/reviews/${code}/findings`, delivery)
        .send({ title: 'x', severity: 'low', assigneeId: delivery.id })
        .expect(403)
      await call('post', `/reviews/${code}/findings`, finTA)
        .send({ title: 'x', severity: 'low', assigneeId: airDelivery.id })
        .expect(400)
      const assignees = (await call('get', `/reviews/${code}/finding-assignees`, finTA).expect(200)).body as {
        id: string
      }[]
      expect(assignees.map((u) => u.id)).toEqual(expect.arrayContaining([delivery.id, finTA.id, finAA.id]))
      expect(assignees.map((u) => u.id)).not.toContain(airDelivery.id)
      expect(assignees.map((u) => u.id)).not.toContain(sales.id)
      await call('get', `/reviews/${code}/finding-assignees`, sales).expect(404)
      await call('post', `/reviews/${code}/findings`, finTA)
        .send({ title: '로그 보존 기간', severity: 'low', assigneeId: delivery.id, dueOn: '2099-01-01' })
        .expect(201)
      expect(await openItems(delivery.id, 'rev_finding_assigned')).toBe(2)
      await decide(code, finTA, { decision: 'approve' }).expect(204)
      await decide(code, finAA, { decision: 'approve', result: 'pass' }).expect(422)
      await decide(code, finAA, { decision: 'approve', result: 'conditional' }).expect(204)
      expect((await detail(delivery, code)).result).toBe('conditional')

      await call('post', `/reviews/${code}/findings/1/transitions`, delivery)
        .send({ action: 'resolve', note: '짧음' })
        .expect(400)
      await call('post', `/reviews/${code}/findings/1/transitions`, delivery)
        .send({
          action: 'resolve',
          note: '캐시 계층을 두 존에 이중화했습니다',
          evidence: [{ name: '구성도', url: 'https://x/y' }],
        })
        .expect(201)
      expect(await openItems(finTA.id, 'rev_finding_resolved')).toBe(1)
      expect(await openItems(delivery.id, 'rev_finding_assigned')).toBe(1)
      await call('post', `/reviews/${code}/findings/1/transitions`, finTA)
        .send({ action: 'close' })
        .expect(201)
      expect((await detail(delivery, code)).result).toBe('conditional')
      const last = (
        await call('post', `/reviews/${code}/findings/2/transitions`, finAA)
          .send({ action: 'accept', note: '이번 범위에서는 감수합니다' })
          .expect(201)
      ).body as { reviewResult: string }
      expect(last.reviewResult).toBe('pass')
      expect((await detail(delivery, code)).result).toBe('pass')
      const audit = await ownerDb().auditEntry.findMany({
        where: { targetId: code },
        select: { action: true },
      })
      expect(audit.map((a) => a.action)).toEqual(
        expect.arrayContaining([
          'review_finding.created',
          'review_finding.resolved',
          'review.result_auto_passed',
        ]),
      )
      const findings = (await call('get', `/reviews/${code}/findings`, delivery).expect(200)).body as {
        no: number
        status: string
        events: { kind: string }[]
      }[]
      expect(findings.map((f) => f.status)).toEqual(['closed', 'accepted'])
      expect(findings[0]?.events.map((e) => e.kind)).toEqual(['created', 'resolved', 'closed'])
    })
  })

  describe('US5 조회·영업 가림', () => {
    it('영업은 결재 요청 이후 리뷰의 진행만 보고 본문·지적 내용·일반 산출물 API는 못 본다', async () => {
      const code = await create(delivery)
      expect(((await call('get', '/reviews', sales).expect(200)).body as { total: number }).total).toBe(0)
      await call('get', `/reviews/${code}`, sales).expect(404)
      await fill(delivery, code)
      await request(code, delivery).expect(204)
      await call('post', `/reviews/${code}/findings`, finTA)
        .send({ title: '비밀 내용', severity: 'medium', assigneeId: delivery.id })
        .expect(201)
      await decide(code, finTA, { decision: 'approve', comment: '비밀 결재 의견' }).expect(204)
      expect((await detail(delivery, code)).stages[0]?.comment).toBe('비밀 결재 의견')
      const page = (await call('get', '/reviews', sales).expect(200)).body as { items: Progress[] }
      expect(page.items.map((i) => i.code)).toEqual([code])
      const d = await detail(sales, code)
      expect(d.kind).toBe('progress')
      expect(d).not.toHaveProperty('version')
      expect(d.findingCounts.open.medium).toBe(1)
      expect(JSON.stringify(d)).not.toContain('비밀 내용')
      expect(JSON.stringify(d)).not.toContain('비밀 결재 의견')
      for (const stage of d.stages) expect(stage).not.toHaveProperty('comment')
      expect(JSON.stringify(page)).not.toContain('비밀 결재 의견')
      expect(JSON.stringify(d)).not.toContain('스트리밍')
      await call('get', `/reviews/${code}/findings`, sales).expect(404)
      await call('get', `/reviews/${code}/versions/1`, sales).expect(404)
      await call('get', `/artifacts/${code}`, sales).expect(404)
      const salesHits = (await call('get', `/search?q=${code}`, sales).expect(200)).body as {
        code: string
        href: string
      }[]
      expect(salesHits).toEqual([expect.objectContaining({ code, href: `/reviews/${code}` })])
      const bySystem = (await call('get', `/search?q=${encodeURIComponent('차세대')}`, delivery).expect(200))
        .body as {
        code: string
      }[]
      expect(bySystem.map((h) => h.code)).toContain(code)
    })

    it('반려 뒤 폐기한 리뷰는 영업 검색·목록에서 빠진다', async () => {
      const code = await create(delivery)
      await fill(delivery, code)
      await request(code, delivery).expect(204)
      await decide(code, finTA, { decision: 'reject', comment: '범위가 맞지 않아 반려합니다' }).expect(204)
      const hits = async () =>
        ((await call('get', `/search?q=${code}`, sales).expect(200)).body as { code: string }[]).map(
          (h) => h.code,
        )
      expect(await hits()).toEqual([code])
      await call('post', `/reviews/${code}/discard`, finTA)
        .send({ reason: '범위가 바뀌어 다시 엽니다' })
        .expect(204)
      expect(await hits()).toEqual([])
      const page = (await call('get', '/reviews', sales).expect(200)).body as { items: { code: string }[] }
      expect(page.items.map((i) => i.code)).not.toContain(code)
    })

    it('목록 필터·검색과 버전 비교, 반출 감사', async () => {
      const code = await create(delivery)
      await fill(delivery, code)
      await request(code, delivery).expect(204)
      await decide(code, finTA, { decision: 'approve' }).expect(204)
      await decide(code, finAA, { decision: 'approve', result: 'pass' }).expect(204)
      const q = async (query: string) =>
        ((await call('get', `/reviews?${query}`, finTA).expect(200)).body as { items: Progress[] }).items.map(
          (i) => i.code,
        )
      expect(await q('result=pass')).toEqual([code])
      expect(await q('status=in_review')).toEqual([])
      expect(await q('q=차세대')).toEqual([code])
      expect(await q(`gateId=${gates['설계']}`)).toEqual([])
      await call('post', `/reviews/${code}/revision`, delivery).expect(201)
      const cmp = (await call('get', `/reviews/${code}/compare?from=1&to=2`, delivery).expect(200)).body as {
        answers: unknown[]
      }
      expect(cmp.answers).toEqual([])
      await call('post', `/reviews/${code}/export`, delivery).send({ versionNo: 1 }).expect(403)
      await call('post', `/reviews/${code}/export`, finTA).send({ versionNo: 1 }).expect(201)
      expect(await ownerDb().auditEntry.count({ where: { action: 'rev.exported' } })).toBe(1)
    })
  })

  describe('US6 재리뷰·폐기', () => {
    it('재리뷰는 최신 템플릿으로 맞추고, 승인되면 이전 승인본은 대체된다. 미승인 리뷰는 폐기 후 다시 만들 수 있다', async () => {
      const code = await create(delivery)
      await fill(delivery, code)
      await request(code, delivery).expect(204)
      await decide(code, finTA, { decision: 'approve' }).expect(204)
      await decide(code, finAA, { decision: 'approve', result: 'pass' }).expect(204)
      const current = (await call('get', `/review-gates/${gates['착수']}/checklist`, admin).expect(200))
        .body as {
        items: Item[]
      }
      await call('post', `/review-gates/${gates['착수']}/checklist`, finTA)
        .send({
          items: [
            { no: current.items[0]?.no, question: '유지 항목', required: true, evidenceRequired: false },
            { question: '새 항목', required: true, evidenceRequired: false },
          ],
        })
        .expect(201)
      const v2 = (await call('post', `/reviews/${code}/revision`, delivery).expect(201)).body as Version
      expect(v2.checklist.versionNo).toBe(2)
      expect(v2.body.answers.map((a) => [a.itemNo, a.answer])).toEqual([
        [1, 'met'],
        [3, null],
      ])
      await fill(delivery, code, 2)
      await request(code, delivery, [finTA, finAA], 2).expect(204)
      await decide(code, finTA, { decision: 'approve' }, 2).expect(204)
      await decide(code, finAA, { decision: 'approve', result: 'pass' }, 2).expect(204)
      expect((await version(delivery, code, 1)).status).toBe('superseded')

      const [cycle] = (await call('get', `/systems/${systemId}/review-cycles`, delivery).expect(200))
        .body as { id: string }[]
      const draftCode = await create(delivery, '설계', { cycleId: cycle?.id })
      await call('post', `/reviews/${draftCode}/discard`, delivery)
        .send({ reason: '범위가 바뀌어 다시 엽니다' })
        .expect(403)
      await call('post', `/reviews/${draftCode}/discard`, finTA)
        .send({ reason: '범위가 바뀌어 다시 엽니다' })
        .expect(204)
      expect((await detail(delivery, draftCode)).status).toBe('discarded')
      await create(delivery, '설계', { cycleId: cycle?.id })
    })
  })

  describe('US6 근거 변경', () => {
    async function approvedPrinciple() {
      const { code } = (
        await call('post', '/principles', finTA)
          .send({
            area: 'TA',
            name: '이벤트 우선',
            scope: { kind: 'divisions', codes: ['FIN'] },
            statement: '서술',
            ...principleV2Rest,
          })
          .expect(201)
      ).body as { code: string }
      await call('post', `/principles/${code}/versions/1/review-request`, finTA)
        .send({ reviewerIds: [finTA2.id] })
        .expect(201)
      await call('post', `/principles/${code}/versions/1/decisions`, finTA2)
        .send({ decision: 'approve' })
        .expect(200)
      return code
    }

    it('근거 원칙이 개정되면 승인 리뷰에 재검토 필요가 붙고, 옛 버전을 인용한 리뷰는 결재 요청이 막힌다', async () => {
      const prn = await approvedPrinciple()
      const grounds = [{ code: prn, versionNo: 1 }]
      const candidates = (await call('get', '/reviews/ground-candidates?q=PRN', delivery).expect(200))
        .body as {
        code: string
        versionNo: number
      }[]
      expect(candidates).toEqual([expect.objectContaining({ code: prn, versionNo: 1 })])
      await call('post', `/review-gates/${gates['착수']}/checklist`, admin)
        .send({
          items: [
            { question: '근거 있는 질문', required: true, evidenceRequired: false, grounds },
            { question: '근거 없는 질문', required: true, evidenceRequired: false },
          ],
        })
        .expect(201)
      const approved = await create(delivery)
      const before = await version(delivery, approved)
      expect(before.checklist.items.map((i) => i.groundChanged)).toEqual([false, false])
      expect(before.needsReviewCauses).toEqual([])
      await fill(delivery, approved, 1, { grounds })
      expect((await version(delivery, approved)).body).toBeTruthy()
      await request(approved, delivery).expect(204)
      await decide(approved, finTA, { decision: 'approve' }).expect(204)
      await decide(approved, finAA, { decision: 'approve', result: 'pass' }).expect(204)
      const pending = await create(delivery, '착수', { newCycle: { name: '2028 2차' } })
      await fill(delivery, pending, 1, { grounds })

      await call('post', `/principles/${prn}/revisions`, finTA).expect(201)
      await call('post', `/principles/${prn}/versions/2/review-request`, finTA)
        .send({ reviewerIds: [finTA2.id] })
        .expect(201)
      await call('post', `/principles/${prn}/versions/2/decisions`, finTA2)
        .send({ decision: 'approve' })
        .expect(200)

      expect((await detail(delivery, approved)).needsReview).toBe(true)
      const after = await version(delivery, approved)
      expect(after.needsReviewCauses).toEqual([`근거 원칙 ${prn}이 v2로 개정됨`])
      expect(after.checklist.items.map((i) => i.groundChanged)).toEqual([true, false])
      const blocked = await request(pending, delivery).expect(422)
      expect(JSON.stringify(blocked.body)).toContain('grounds-retired')
      await call('post', `/reviews/${approved}/review-completion`, delivery)
        .send({ versionNo: 1, comment: '개정 내용이 이 설계에 영향 없음' })
        .expect(403)
      await call('post', `/reviews/${approved}/review-completion`, finTA)
        .send({ versionNo: 1, comment: '개정 내용이 이 설계에 영향 없음' })
        .expect(204)
      expect((await detail(delivery, approved)).needsReview).toBe(false)
    })
  })

  describe('US7 게이트·템플릿 관리', () => {
    it('게이트는 관리자만, 템플릿은 관리자·아키텍트가 고치고, 게이트는 삭제 없이 사용 중지만 된다', async () => {
      await call('post', '/review-gates', finTA).send({ name: '분석' }).expect(403)
      await call('post', '/review-gates', admin).send({ name: '설계' }).expect(409)
      await call('post', `/review-gates/${gates['설계']}/checklist`, delivery)
        .send({ items: [{ question: 'q', required: true, evidenceRequired: false }] })
        .expect(403)
      await call('delete', `/review-gates/${gates['설계']}`, admin).expect(404)
      await call('patch', `/review-gates/${gates['설계']}`, admin).send({ active: false }).expect(200)
      await call('post', '/reviews', delivery)
        .send({ systemId, gateId: gates['설계'], newCycle: { name: 'n' } })
        .expect(400)
      const order = [gates['오픈 전'], gates['착수'], gates['설계']]
      await call('put', '/review-gates/order', admin).send({ gateIds: order }).expect(204)
      const list = (await call('get', '/review-gates', delivery).expect(200)).body as { id: string }[]
      expect(list.map((g) => g.id)).toEqual(order)
      expect(await ownerDb().auditEntry.count({ where: { action: 'review_gate.deactivated' } })).toBe(1)
    })
  })

  describe('US8 기한 알림', () => {
    it('기한 3일 안의 열린 지적사항은 한 번만 알리고, 비밀값이 없으면 거부한다', async () => {
      const code = await create(delivery)
      await fill(delivery, code)
      await request(code, delivery).expect(204)
      const soon = new Date(Date.now() + 24 * 3_600_000).toISOString().slice(0, 10)
      await call('post', `/reviews/${code}/findings`, finTA)
        .send({ title: '기한 임박', severity: 'medium', assigneeId: delivery.id, dueOn: soon })
        .expect(201)
      await t.http().get('/api/v1/internal/cron/finding-deadlines').expect(401)
      for (let i = 0; i < 2; i++)
        await t
          .http()
          .get('/api/v1/internal/cron/finding-deadlines')
          .set('Authorization', `Bearer ${TEST_CRON_SECRET}`)
          .expect(200)
      expect(
        await ownerDb().notification.count({ where: { recipientId: delivery.id, kind: 'rev_finding_due' } }),
      ).toBe(1)
    })
  })
})
