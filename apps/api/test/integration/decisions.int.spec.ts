import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { principleV2Rest } from '../support/principle-fields.js'
import { createUser, type TestUser } from '../support/session.js'

type Version = {
  code: string
  versionNo: number
  status: string
  displayStatus: string
  proposal: boolean
  options: { no: number; name: string }[]
  decision: { optionNo: number; optionName: string } | null
  technologies: { id: string; name: string }[]
  systems: { id: string; name: string }[]
  grounds: { citation: string; kind: string; technology: string | null }[]
  supersedes: { code: string; status: string }[]
  supersededBy: { code: string } | null
  exception: { reason: string; conflicts: { citation: string }[] } | null
  conformance: { citation: string; requirement: string }[]
  problems: { type: string; blocking: boolean }[]
  needsReview: boolean
  needsReviewCauses: string[]
  etag: string
  permissions: Record<string, boolean>
}
type Summary = { code: string; status: string; decision: string | null; supersededBy: string | null }
type Page = { items: Summary[]; total: number }

const principle = { statement: '서술', ...principleV2Rest }

describe('ADR 관리 (004)', () => {
  let t: TestApp
  let leaf: string
  const call = (method: 'get' | 'post' | 'patch' | 'delete', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const version = async (user: TestUser, code: string, versionNo = 1) =>
    (await call('get', `/adrs/${code}/versions/${versionNo}`, user).expect(200)).body as Version
  const tech = async (user: TestUser, name: string) =>
    (
      (await call('post', '/technologies', user).send({ name, defaultCategoryId: leaf }).expect(201))
        .body as { id: string }
    ).id

  type Scope = { kind: 'common' } | { kind: 'divisions'; codes: string[] }
  const FIN: Scope = { kind: 'divisions', codes: ['FIN'] }

  async function approvedPrinciple(author: TestUser, reviewer: TestUser, scope: Scope = FIN) {
    const { code } = (
      await call('post', '/principles', author)
        .send({
          area: 'TA',
          name: `원칙 ${Date.now()}`,
          scope,
          ...principle,
        })
        .expect(201)
    ).body as { code: string }
    await call('post', `/principles/${code}/versions/1/review-request`, author)
      .send({ reviewerIds: [reviewer.id] })
      .expect(201)
    await call('post', `/principles/${code}/versions/1/decisions`, reviewer)
      .send({ decision: 'approve' })
      .expect(200)
    return `${code}@v1`
  }

  /** 금융 TA 기준선(항목 기술 → 수준) 승인 */
  async function approvedBaseline(
    author: TestUser,
    reviewer: TestUser,
    prn: string,
    items: [string, string][],
    scope: Scope = FIN,
  ) {
    const { code } = (
      await call('post', '/baselines', author).send({ area: 'TA', name: '금융 기준선', scope }).expect(201)
    ).body as { code: string }
    const v = (await call('get', `/baselines/${code}/versions/1`, author).expect(200)).body as {
      etag: string
    }
    await call('patch', `/baselines/${code}/versions/1`, author)
      .set('If-Match', v.etag)
      .send({
        name: '금융 기준선',
        scope,
        overview: '',
        grounds: [prn],
        base: null,
        items: items.map(([technologyId, level]) => ({
          technologyId,
          categoryId: leaf,
          level,
          replacementNo: null,
        })),
      })
      .expect(200)
    await call('post', `/baselines/${code}/versions/1/review-request`, author)
      .send({ reviewerIds: [reviewer.id] })
      .expect(201)
    await call('post', `/baselines/${code}/versions/1/decisions`, reviewer)
      .send({ decision: 'approve', acknowledgeUnresolved: true })
      .expect(200)
    return code
  }

  async function create(
    user: TestUser,
    area = 'TA',
    scope: Record<string, unknown> = { kind: 'divisions', codes: ['FIN'] },
  ) {
    return (
      await call('post', '/adrs', user).send({ area, title: '이벤트 스트리밍 도입', scope }).expect(201)
    ).body as {
      code: string
      proposal: boolean
    }
  }

  const draft = (extra: Record<string, unknown> = {}) => ({
    title: '이벤트 스트리밍 도입',
    scope: { kind: 'divisions', codes: ['FIN'] },
    context: '주문 이벤트가 급증한다.',
    drivers: ['처리량', ' ', '운영 부담'],
    options: [
      { name: 'RDBMS 폴링', pros: ['단순'], cons: ['지연'] },
      { name: '이벤트 스트리밍', pros: ['확장성'], cons: ['운영 부담'] },
    ],
    decision: { optionKey: 'index:1', rationale: '처리량 요구를 만족한다.' },
    consequences: { positive: ['확장'], negative: ['학습 비용'], risks: [] },
    technologyIds: [],
    systemIds: [],
    grounds: [],
    supersedes: [],
    ...extra,
  })

  async function save(
    user: TestUser,
    code: string,
    body: Record<string, unknown>,
    status = 200,
    versionNo = 1,
  ) {
    const etag = (await version(user, code, versionNo)).etag
    return call('patch', `/adrs/${code}/versions/${versionNo}`, user)
      .set('If-Match', etag)
      .send(body)
      .expect(status)
  }

  async function approve(
    code: string,
    author: TestUser,
    reviewers: TestUser[],
    extra: Record<string, unknown> = {},
    versionNo = 1,
  ) {
    await call('post', `/adrs/${code}/versions/${versionNo}/review-request`, author)
      .send({ reviewerIds: reviewers.map((r) => r.id), ...extra })
      .expect(201)
    for (const reviewer of reviewers)
      await call('post', `/adrs/${code}/versions/${versionNo}/decisions`, reviewer)
        .send({ decision: 'approve', acknowledgeUnresolved: true })
        .expect(200)
  }

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(async () => {
    await resetDatabase()
    leaf = (
      await ownerDb().taxonomyTerm.findFirstOrThrow({
        where: { scheme: 'tech_category', active: true, parentId: { not: null } },
        orderBy: { code: 'asc' },
      })
    ).id
  })

  describe('작성·제안 (US1)', () => {
    it('아키텍트가 만들고 대안·결정·근거(원칙·기준선 항목)·관련 기술·시스템을 저장하며, 권한·충돌을 지킨다', async () => {
      const a = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const b = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
      const prn = await approvedPrinciple(b, a)
      const kafka = await tech(a, 'Kafka')
      const pg = await tech(a, 'PostgreSQL')
      const bsl = await approvedBaseline(a, b, prn, [[pg, 'standard']])
      const system = (
        await call('post', '/systems', a).send({ name: '주문 시스템', divisionCode: 'FIN' }).expect(201)
      ).body as {
        id: string
      }

      await call('post', '/adrs', sales)
        .send({ area: 'TA', title: 'x', scope: { kind: 'common' } })
        .expect(403)
      await call('post', '/adrs', a)
        .send({ area: 'AA', title: 'x', scope: { kind: 'divisions', codes: ['FIN'] } })
        .expect(403)
      const { code, proposal } = await create(a)
      expect(code).toMatch(/^ADR-\d{4}$/)
      expect(proposal).toBe(false)

      await save(
        a,
        code,
        draft({ technologyIds: [kafka], systemIds: [system.id], grounds: [prn, `${bsl}@v1 #1`] }),
      )
      await save(a, code, draft({ grounds: [`${bsl}@v1 #9`] }), 400)
      await save(a, code, draft({ grounds: [`${bsl}@v1`] }), 400)
      const v = await version(a, code)
      expect(v.options.map((o) => [o.no, o.name])).toEqual([
        [1, 'RDBMS 폴링'],
        [2, '이벤트 스트리밍'],
      ])
      expect(v.decision).toMatchObject({ optionNo: 2, optionName: '이벤트 스트리밍' })
      expect(v.technologies.map((x) => x.name)).toEqual(['Kafka'])
      expect(v.systems.map((x) => x.name)).toEqual(['주문 시스템'])
      expect(v.grounds.map((g) => [g.citation, g.kind, g.technology])).toEqual([
        [prn, 'principle', null],
        [`${bsl}@v1 #1`, 'baseline-item', 'PostgreSQL'],
      ])
      expect(v.problems).toEqual([])

      // 이전 ETag로 저장하면 충돌
      await call('patch', `/adrs/${code}/versions/1`, a).set('If-Match', '"0"').send(draft()).expect(409)
      // 대안을 지우면 지운 번호는 다시 쓰지 않는다
      await save(
        a,
        code,
        draft({
          options: [{ no: 2, name: '이벤트 스트리밍' }, { name: '새 대안' }],
          decision: { optionKey: 'no:2', rationale: '' },
        }),
      )
      expect((await version(a, code)).options.map((o) => o.no)).toEqual([2, 3])
      // 영업은 초안을 볼 수 없다
      await call('get', `/adrs/${code}`, sales).expect(404)
    })

    it('수행팀은 제안만 하고, 같은 범위·영역 아키텍트가 넘겨받거나 돌려보낸다', async () => {
      const delivery = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
      const fin = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const fin2 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const air = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })

      await call('post', '/adrs', delivery)
        .send({ area: 'TA', title: 'x', scope: { kind: 'divisions', codes: ['AIR'] } })
        .expect(403)
      const { code, proposal } = await create(delivery)
      expect(proposal).toBe(true)
      await save(delivery, code, draft())
      const v = await version(delivery, code)
      expect(v).toMatchObject({ proposal: true, displayStatus: 'proposal' })
      expect(v.permissions.requestReview).toBe(false)
      const waiting = await ownerDb().workItem.findMany({
        where: { kind: 'adr_proposal_waiting', doneAt: null },
      })
      expect(waiting.map((w) => w.assigneeId).sort()).toEqual([fin.id, fin2.id].sort())

      await call('post', `/adrs/${code}/versions/1/review-request`, fin)
        .send({ reviewerIds: [fin2.id] })
        .expect(403)
      await call('post', `/adrs/${code}/takeover`, air).expect(404)
      await call('post', `/adrs/${code}/takeover`, fin).expect(200)
      expect((await ownerDb().artifact.findUniqueOrThrow({ where: { code } })).ownerId).toBe(fin.id)
      expect(await ownerDb().workItem.count({ where: { kind: 'adr_proposal_waiting', doneAt: null } })).toBe(
        0,
      )
      expect(
        await ownerDb().auditEntry.count({ where: { action: 'artifact.owner_transferred', targetId: code } }),
      ).toBe(1)
      await call('post', `/adrs/${code}/takeover`, fin2).expect(409)
      // 제안 작성자는 넘겨받은 뒤에도 고칠 수 있다
      await save(delivery, code, draft({ context: '보충' }))
      await call('post', `/adrs/${code}/versions/1/review-request`, fin)
        .send({ reviewerIds: [fin2.id] })
        .expect(201)

      const second = await create(delivery)
      await call('post', `/adrs/${second.code}/proposal-return`, fin).send({ reason: '짧음' }).expect(400)
      await call('post', `/adrs/${second.code}/proposal-return`, fin)
        .send({ reason: '이미 ADR-0001에서 다룬 결정입니다' })
        .expect(204)
      expect((await ownerDb().artifact.findUniqueOrThrow({ where: { code: second.code } })).lifecycle).toBe(
        'deprecated',
      )
    })
  })

  describe('검토·기준선 예외 (US2)', () => {
    it('전원 승인으로 확정하고, 금지 기술은 예외 사유와 그 기준선 쪽 아키텍트 검토자가 있어야 요청·승인된다', async () => {
      const aa = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'FIN' }] })
      const aa2 = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'FIN' }] })
      const ta = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const ta2 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const prn = await approvedPrinciple(ta2, ta)
      const oracle = await tech(ta, 'Oracle')
      const bsl = await approvedBaseline(ta, ta2, prn, [[oracle, 'prohibited']])

      const { code } = await create(aa, 'AA')
      await save(aa, code, draft({ technologyIds: [oracle] }))
      const v = await version(aa, code)
      expect(v.conformance.map((c) => [c.citation, c.requirement])).toEqual([
        [`${bsl}@v1 #1`, 'TA · 금융 아키텍트'],
      ])
      expect(v.problems.find((p) => p.type === 'baseline-conflict')?.blocking).toBe(false)

      const candidates = (await call('get', `/adrs/${code}/versions/1/reviewer-candidates`, aa).expect(200))
        .body as { userId: string; meets: string[] }[]
      expect(candidates.map((c) => c.userId).sort()).toEqual([aa2.id, ta.id, ta2.id].sort())
      expect(candidates.find((c) => c.userId === ta.id)?.meets).toEqual([`${bsl} — TA · 금융 아키텍트`])
      expect(candidates.find((c) => c.userId === aa2.id)?.meets).toEqual([])

      const noReason = await call('post', `/adrs/${code}/versions/1/review-request`, aa)
        .send({ reviewerIds: [aa2.id] })
        .expect(422)
      expect((noReason.body as { type: string }).type).toContain('baseline-exception-required')
      const noReviewer = await call('post', `/adrs/${code}/versions/1/review-request`, aa)
        .send({ reviewerIds: [aa2.id], exceptionReason: '레거시 연계 때문에 한시 사용합니다' })
        .expect(422)
      expect((noReviewer.body as { type: string }).type).toContain('reviewer-requirement')
      await approve(code, aa, [aa2, ta], { exceptionReason: '레거시 연계 때문에 한시 사용합니다' })
      const approved = await version(aa, code)
      expect(approved.status).toBe('approved')
      expect(
        await ownerDb().notification.count({ where: { kind: 'adr_approved', recipientId: aa.id } }),
      ).toBe(1)
      expect(await ownerDb().workItem.count({ where: { kind: 'adr_review', doneAt: null } })).toBe(0)
      expect(approved.exception).toMatchObject({
        reason: '레거시 연계 때문에 한시 사용합니다',
        conflicts: [{ citation: `${bsl}@v1 #1` }],
      })
      expect(
        await ownerDb().auditEntry.count({ where: { action: 'adr.exception_recorded', targetId: code } }),
      ).toBe(1)
    })

    it('한 명이라도 반려하면 반려되고, 작성자·편집자는 검토자가 될 수 없다', async () => {
      const a = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const b = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const c = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const { code } = await create(a)
      await save(a, code, draft())
      await call('post', `/adrs/${code}/versions/1/review-request`, a)
        .send({ reviewerIds: [a.id] })
        .expect(400)
      await call('post', `/adrs/${code}/versions/1/review-request`, a)
        .send({ reviewerIds: [b.id, c.id] })
        .expect(201)
      const open = (userId: string) =>
        ownerDb().workItem.count({ where: { kind: 'adr_review', assigneeId: userId, doneAt: null } })
      expect([await open(b.id), await open(c.id)]).toEqual([1, 1])
      await call('post', `/adrs/${code}/versions/1/decisions`, b)
        .send({ decision: 'approve', acknowledgeUnresolved: true })
        .expect(200)
      expect((await version(a, code)).status).toBe('in_review')
      expect([await open(b.id), await open(c.id)]).toEqual([0, 1])
      await call('post', `/adrs/${code}/versions/1/decisions`, c)
        .send({ decision: 'reject', comment: '대안 비교가 부족합니다' })
        .expect(200)
      expect((await version(a, code)).status).toBe('rejected')
      // 반려되면 남은 검토 할 일은 정리되고 작성자에게 반려 알림이 간다
      expect(await open(c.id)).toBe(0)
      expect(await ownerDb().notification.count({ where: { kind: 'adr_rejected', recipientId: a.id } })).toBe(
        1,
      )
    })
  })

  describe('다른 부문 검토자 요건 (ADR-0021)', () => {
    it('금융 ADR이 전사 공통 기준선과 어긋나면 공통 아키텍트가 마지막 승인자여도 확정·대체된다', async () => {
      const commonA = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'COMMON' }] })
      const commonB = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'COMMON' }] })
      const finA = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const finB = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const common: Scope = { kind: 'common' }
      const prn = await approvedPrinciple(commonA, commonB, common)
      const oracle = await tech(commonA, 'Oracle')
      await approvedBaseline(commonA, commonB, prn, [[oracle, 'prohibited']], common)

      const old = await create(finA)
      await save(finA, old.code, draft({ technologyIds: [oracle] }))
      const reason = { exceptionReason: '레거시 연계 때문에 한시 사용합니다' }
      // 공통 아키텍트(commonA)가 마지막에 승인해 확정을 일으킨다
      await approve(old.code, finA, [finB, commonA], reason)
      expect((await version(finA, old.code)).status).toBe('approved')
      // 검토에 참여한 공통 아키텍트는 확정본을 본다
      await call('get', `/adrs/${old.code}`, commonA).expect(200)

      const next = (await call('post', `/adrs/${old.code}/supersede-draft`, finA).expect(201)).body as {
        code: string
      }
      await approve(next.code, finA, [finB, commonA], reason)
      const oldView = (await call('get', `/adrs/${old.code}`, finA).expect(200)).body as {
        lifecycle: string
        supersededBy: string
      }
      expect(oldView).toMatchObject({ lifecycle: 'deprecated', supersededBy: next.code })
    })
  })

  describe('조회 (US3)', () => {
    it('목록 필터·영업 노출·기술별 결정·반출을 지킨다', async () => {
      const a = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const b = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
      const kafka = await tech(a, 'Kafka')
      const first = await create(a)
      await save(a, first.code, draft({ technologyIds: [kafka] }))
      await approve(first.code, a, [b])
      const second = await create(a)
      await save(a, second.code, draft({ title: '캐시 도입' }))

      const all = (await call('get', '/adrs', a).expect(200)).body as Page
      expect(all.items.map((i) => i.code).sort()).toEqual([first.code, second.code].sort())
      const salesView = (await call('get', '/adrs', sales).expect(200)).body as Page
      expect(salesView.items.map((i) => i.code)).toEqual([first.code])
      expect(salesView.items[0]?.decision).toBe('이벤트 스트리밍')
      const byTech = (await call('get', `/adrs?technologyId=${kafka}`, a).expect(200)).body as Page
      expect(byTech.items.map((i) => i.code)).toEqual([first.code])
      const decisions = (await call('get', `/technologies/${kafka}/decisions`, sales).expect(200))
        .body as Summary[]
      expect(decisions.map((d) => d.code)).toEqual([first.code])
      const other = await tech(a, 'Redis')
      const counts = (
        await call('get', `/adrs/technology-decision-counts?ids=${kafka},${other}`, sales).expect(200)
      ).body as Record<string, number>
      expect(counts).toEqual({ [kafka]: 1 })
      await call('get', '/adrs/technology-decision-counts?ids=not-a-uuid', a).expect(400)

      await call('post', '/adrs/exports', sales).send({ code: first.code, versionNo: 1 }).expect(403)
      await call('post', '/adrs/exports', a).send({ code: first.code, versionNo: 1 }).expect(201)
      expect(await ownerDb().auditEntry.count({ where: { action: 'adr.exported' } })).toBe(1)
    })
  })

  describe('개정·대체 (US4)', () => {
    it('개정에서 결정을 바꾸면 막고, 새 ADR로 대체하면 기존 ADR이 대체됨이 된다', async () => {
      const a = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const b = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const old = await create(a)
      await save(a, old.code, draft())
      await approve(old.code, a, [b])

      await call('post', `/adrs/${old.code}/revisions`, a).expect(201)
      const v2 = await version(a, old.code, 2)
      const locked = await call('patch', `/adrs/${old.code}/versions/2`, a)
        .set('If-Match', v2.etag)
        .send(
          draft({
            options: v2.options.map((o) => ({ no: o.no, name: o.name })),
            decision: { optionKey: 'no:1', rationale: '' },
          }),
        )
        .expect(422)
      expect((locked.body as { type: string }).type).toContain('decision-locked')

      const created = (await call('post', `/adrs/${old.code}/supersede-draft`, a).expect(201)).body as {
        code: string
      }
      const next = await version(a, created.code)
      expect(next.supersedes.map((s) => s.code)).toEqual([old.code])
      expect(next.decision?.optionName).toBe('이벤트 스트리밍')
      await save(a, created.code, draft({ supersedes: [created.code] }), 422)
      await approve(created.code, a, [b])

      const oldView = (await call('get', `/adrs/${old.code}`, a).expect(200)).body as {
        lifecycle: string
        supersededBy: string
      }
      expect(oldView).toMatchObject({ lifecycle: 'deprecated', supersededBy: created.code })
      expect(
        await ownerDb().auditEntry.count({ where: { action: 'adr.superseded', targetId: old.code } }),
      ).toBe(1)
      expect(
        await ownerDb().notification.count({ where: { kind: 'adr_superseded', recipientId: a.id } }),
      ).toBe(1)
      const list = (await call('get', '/adrs?includeRetired=true', a).expect(200)).body as Page
      expect(list.items.find((i) => i.code === old.code)).toMatchObject({
        status: 'superseded_by',
        supersededBy: created.code,
      })
    })
  })

  describe('관계 보기·타임라인 (US6)', () => {
    it('대체 사슬·같은 기술 ADR을 그래프로, 승인·대체를 시간순 타임라인으로 돌려주고 권한 밖은 막는다', async () => {
      const a = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const b = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const air = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })
      const kafka = await tech(a, 'Kafka')
      const old = await create(a)
      await save(a, old.code, draft({ technologyIds: [kafka] }))
      await approve(old.code, a, [b])
      const other = await create(a)
      await save(a, other.code, draft({ title: '로그 수집', technologyIds: [kafka] }))
      await approve(other.code, a, [b])
      const created = (await call('post', `/adrs/${old.code}/supersede-draft`, a).expect(201)).body as {
        code: string
      }
      await approve(created.code, a, [b])

      type Graph = {
        nodes: { id: string; focus: boolean }[]
        edges: { from: string; to: string; kind: string }[]
      }
      const graph = (await call('get', `/adrs/${created.code}/graph`, a).expect(200)).body as Graph
      expect(graph.nodes.find((n) => n.focus)?.id).toBe(created.code)
      expect(graph.edges).toContainEqual({ from: created.code, to: old.code, kind: 'supersedes' })
      expect(graph.edges).toContainEqual({ from: created.code, to: other.code, kind: 'shares-technology' })
      await call('get', `/adrs/${created.code}/graph`, air).expect(404)

      type Event = { kind: string; code: string; by: string | null }
      const events = (await call('get', `/adrs/timeline?technologyId=${kafka}`, a).expect(200))
        .body as Event[]
      expect(events.map((e) => [e.kind, e.code])).toEqual([
        ['approved', old.code],
        ['approved', other.code],
        ['approved', created.code],
        ['superseded', old.code],
      ])
      expect(events.at(-1)?.by).toBe(created.code)
      expect((await call('get', `/adrs/timeline?technologyId=${kafka}`, air).expect(200)).body).toEqual([])
      await call('get', '/adrs/timeline', a).expect(400)
    })
  })

  describe('재검토 (US5)', () => {
    it('근거 기준선이 개정 승인되면 재검토 필요와 원인이 붙고, 재검토 완료로 해제한다', async () => {
      const a = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const b = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const air = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })
      const prn = await approvedPrinciple(b, a)
      const pg = await tech(a, 'PostgreSQL')
      const bsl = await approvedBaseline(a, b, prn, [[pg, 'standard']])
      const { code } = await create(a)
      await save(a, code, draft({ grounds: [`${bsl}@v1 #1`] }))
      await approve(code, a, [b])

      await call('post', `/baselines/${bsl}/revisions`, a).expect(201)
      await call('post', `/baselines/${bsl}/versions/2/review-request`, a)
        .send({ reviewerIds: [b.id] })
        .expect(201)
      await call('post', `/baselines/${bsl}/versions/2/decisions`, b)
        .send({ decision: 'approve', acknowledgeUnresolved: true })
        .expect(200)

      const flagged = await version(a, code)
      expect(flagged.needsReview).toBe(true)
      expect(flagged.needsReviewCauses).toEqual([`근거 기준선 ${bsl}이 v2로 개정됨`])
      await call('delete', `/adrs/${code}/versions/1/needs-review`, air)
        .send({ reason: '결정은 여전히 유효합니다' })
        .expect(404)
      await call('delete', `/adrs/${code}/versions/1/needs-review`, a).send({ reason: '짧음' }).expect(400)
      await call('delete', `/adrs/${code}/versions/1/needs-review`, a)
        .send({ reason: '결정은 여전히 유효합니다' })
        .expect(204)
      expect((await version(a, code)).needsReview).toBe(false)
    })
  })
})
