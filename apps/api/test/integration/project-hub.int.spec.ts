import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { kstToday } from '../../src/shared/time/date.js'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { governanceData } from '../support/governance-data.js'
import { createUser, type TestUser } from '../support/session.js'

type Signal = { key: string; level: string; count: number; refs: string[] }
type Overview = {
  project: { phase: string; leadArchitect: { id: string } | null; pm: { id: string } | null }
  health: { level: string; signals: Signal[] }
  nextGate: { name: string; overdue: boolean } | null
  gates: {
    name: string
    state: string
    overdue: boolean
    dueOn: string | null
    reviews: { code: string; progressOnly: boolean }[]
  }[]
  decisions: { total: number; counts: Record<string, number>; items: { code: string }[] }
  technologies: { name: string; level: string | null; citation: string | null; adrs: string[] }[]
  ai: { total: number }
  activity: { kind: string; code: string | null }[]
}
type ListItem = {
  code: string
  phase: string
  summary: {
    health: { level: string; signals: Signal[] }
    nextGate: { name: string; overdue: boolean } | null
    counts: { adrs: number; reviews: number }
  }
}

const shift = (days: number) => {
  const d = new Date(`${kstToday()}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

describe('프로젝트 허브 (012 FR-001~FR-008)', () => {
  let t: TestApp
  let admin: TestUser
  let finTA: TestUser
  let finTA2: TestUser
  let delivery: TestUser
  let sales: TestUser
  let airTA: TestUser
  let leaf: string

  const call = (method: 'get' | 'post' | 'patch' | 'put', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const overview = async (user: TestUser, id: string) =>
    (await call('get', `/projects/${id}/overview`, user).expect(200)).body as Overview
  const list = async (user: TestUser, query = '') =>
    ((await call('get', `/projects${query}`, user).expect(200)).body as { items: ListItem[] }).items

  async function gate(name: string) {
    const { id } = (await call('post', '/review-gates', admin).send({ name }).expect(201)).body as {
      id: string
    }
    await call('post', `/review-gates/${id}/checklist`, admin)
      .send({ items: [{ question: `${name} 질문`, required: true, evidenceRequired: false }] })
      .expect(201)
    await call('post', `/review-gates/${id}/approval-line`, admin)
      .send({ stages: [{ name: 'TA 검토', area: 'TA' }] })
      .expect(201)
    return id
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
    admin = await createUser({ name: '관리자', grants: [{ role: 'admin' }] })
    finTA = await createUser({ name: '김리드', grants: [{ role: 'architect', division: 'FIN', area: 'TA' }] })
    finTA2 = await createUser({
      name: '박검토',
      grants: [{ role: 'architect', division: 'FIN', area: 'TA' }],
    })
    delivery = await createUser({ name: '이수행', grants: [{ role: 'delivery', division: 'FIN' }] })
    sales = await createUser({ name: '최영업', grants: [{ role: 'sales', division: 'FIN' }] })
    airTA = await createUser({ name: '항공', grants: [{ role: 'architect', division: 'AIR', area: 'TA' }] })
  })

  it('단계·리드·PM·게이트 계획 기한을 저장·검증하고 후보는 관리자·그 부문 아키텍트만 본다', async () => {
    const kickoff = await gate('착수')
    const created = (
      await call('post', '/projects', finTA)
        .send({
          divisionCode: 'FIN',
          code: 'NGB',
          name: '차세대 정산',
          phase: 'design',
          leadArchitectId: finTA.id,
          pmId: delivery.id,
          gatePlan: [{ gateId: kickoff, dueOn: '2027-02-01' }],
        })
        .expect(201)
    ).body as {
      id: string
      etag: string
      phase: string
      leadArchitect: { name: string }
      gatePlan: { gateName: string }[]
    }
    expect(created).toMatchObject({
      phase: 'design',
      leadArchitect: { name: '김리드' },
      gatePlan: [{ gateName: '착수', dueOn: '2027-02-01' }],
    })
    await call('patch', `/projects/${created.id}`, finTA)
      .set('If-Match', created.etag)
      .send({ pmId: '0190a000-0000-7000-8000-000000000000' })
      .expect(400)
    await call('patch', `/projects/${created.id}`, finTA)
      .set('If-Match', created.etag)
      .send({
        gatePlan: [
          { gateId: kickoff, dueOn: '2027-02-01' },
          { gateId: kickoff, dueOn: '2027-03-01' },
        ],
      })
      .expect(400)
    await call('patch', `/projects/${created.id}`, finTA)
      .set('If-Match', created.etag)
      .send({ phase: 'nope' })
      .expect(400)
    const updated = (
      await call('patch', `/projects/${created.id}`, finTA)
        .set('If-Match', created.etag)
        .send({ phase: 'build', pmId: null, gatePlan: [] })
        .expect(200)
    ).body as { phase: string; pm: unknown; gatePlan: unknown[] }
    expect(updated).toMatchObject({ phase: 'build', pm: null, gatePlan: [] })
    const log = await ownerDb().auditEntry.findFirst({
      where: { action: 'project.updated', targetId: created.id },
    })
    expect(log?.before).toMatchObject({ phase: 'design', pm: delivery.id })

    const leads = (await call('get', '/projects/member-candidates?division=FIN&role=lead', finTA).expect(200))
      .body as { name: string }[]
    expect(leads.map((u) => u.name)).toEqual(['김리드', '박검토'])
    const pms = (
      await call('get', '/projects/member-candidates?division=FIN&role=pm&q=수행', admin).expect(200)
    ).body as { name: string }[]
    expect(pms.map((u) => u.name)).toEqual(['이수행'])
    await call('get', '/projects/member-candidates?division=FIN&role=lead', delivery).expect(403)
    await call('get', '/projects/member-candidates?division=FIN&role=lead', airTA).expect(403)
  })

  it('개요: 게이트 진행·기한 초과, 금지 기술, 건강 이유, 열람 규칙(다른 부문 404·영업 진행만·AI 본인만)', async () => {
    const data = governanceData(t, { admin, ta: finTA, ta2: finTA2, delivery }, leaf)
    const struts = await data.technology('Struts 1')
    const kafka = await data.technology('Kafka')
    const ground = await data.principle()
    await data.baseline(ground, [
      [struts, 'prohibited'],
      [kafka, 'standard'],
    ])
    const kickoff = await gate('착수')
    const design = await gate('설계')
    const system = (
      (await call('post', '/systems', admin).send({ name: '정산 배치', divisionCode: 'FIN' }).expect(201))
        .body as { id: string }
    ).id
    const project = (
      await call('post', '/projects', admin)
        .send({
          divisionCode: 'FIN',
          code: 'NGB',
          name: '차세대 정산',
          phase: 'design',
          systemIds: [system],
          gatePlan: [
            { gateId: kickoff, dueOn: shift(-3) },
            { gateId: design, dueOn: shift(7) },
          ],
        })
        .expect(201)
    ).body as { id: string }
    const quiet = (
      await call('post', '/projects', admin)
        .send({ divisionCode: 'FIN', code: 'QUIET', name: '조용한 프로젝트', phase: 'planning' })
        .expect(201)
    ).body as { id: string }

    // 리뷰(착수): 결재 요청까지 → 영업은 진행 모양으로 본다
    const { code: review } = (
      await call('post', '/reviews', delivery)
        .send({ systemId: system, gateId: kickoff, projectCode: 'FIN/NGB', newCycle: { name: '2027 1차' } })
        .expect(201)
    ).body as { code: string }
    const rv = (await call('get', `/reviews/${review}/versions/1`, delivery).expect(200)).body as {
      etag: string
      title: string
    }
    await call('put', `/reviews/${review}/versions/1`, delivery)
      .set('If-Match', rv.etag)
      .send({
        title: rv.title,
        summary: '요약',
        technologyIds: [],
        links: [],
        answers: [{ itemNo: 1, answer: 'met', note: '', evidence: [] }],
        grounds: [],
      })
      .expect(200)
    await call('post', `/reviews/${review}/versions/1/review-request`, delivery)
      .send({ stages: [{ order: 1, userId: finTA.id }] })
      .expect(204)

    // ADR 초안: 금지 기술(Struts)·표준 기술(Kafka)을 고른다 → 작성자·관리자만 본다
    const { code: adr } = (
      await call('post', '/adrs', finTA)
        .send({
          area: 'TA',
          title: '정산 화면 프레임워크',
          scope: { kind: 'divisions', codes: ['FIN'] },
          projectCode: 'FIN/NGB',
        })
        .expect(201)
    ).body as { code: string }
    const av = (await call('get', `/adrs/${adr}/versions/1`, finTA).expect(200)).body as { etag: string }
    await call('patch', `/adrs/${adr}/versions/1`, finTA)
      .set('If-Match', av.etag)
      .send({
        title: '정산 화면 프레임워크',
        scope: { kind: 'divisions', codes: ['FIN'] },
        context: '배경',
        drivers: [],
        options: [{ name: 'Struts', pros: [], cons: [] }],
        decision: { optionKey: 'index:0', rationale: '이유' },
        consequences: { positive: [], negative: [], risks: [] },
        technologyIds: [struts, kafka],
        systemIds: [system],
        grounds: [],
        supersedes: [],
      })
      .expect(200)

    // AI 권고 요청: 리드 아키텍트 본인 것
    await ownerDb().aiRequest.create({
      data: {
        kind: 'advice',
        requesterId: finTA.id,
        status: 'completed',
        finishedAt: new Date(),
        requirementText: '정산 배치 이벤트 처리 방식을 추천해 주세요',
        projectId: project.id,
        inputHash: 'a'.repeat(64),
      },
    })

    const full = await overview(admin, project.id)
    expect(full.gates.map((g) => [g.name, g.state, g.overdue])).toEqual([
      ['착수', 'in_review', true],
      ['설계', 'upcoming', false],
    ])
    expect(full.nextGate).toMatchObject({ name: '착수', overdue: true })
    expect(full.technologies.map((x) => [x.name, x.level, x.adrs])).toEqual([
      ['Struts 1', 'prohibited', [adr]],
      ['Kafka', 'standard', [adr]],
    ])
    expect(full.technologies[0]?.citation).toMatch(/^BSL-[A-Z]+-\d{4}@v1 #\d+$/)
    expect(full.health.level).toBe('risk')
    expect(full.health.signals.map((s) => [s.key, s.refs])).toEqual([
      ['gate_overdue', ['착수']],
      ['prohibited_tech', ['Struts 1']],
      ['gate_due_soon', ['설계']],
    ])
    expect(full.decisions).toMatchObject({ total: 1, counts: { draft: 1 } })
    expect(full.ai.total).toBe(1)
    expect(full.activity.map((a) => a.kind)).toEqual(
      expect.arrayContaining(['adr_created', 'review_created', 'ai_request']),
    )

    const lead = await overview(finTA, project.id)
    expect(lead.ai.total).toBe(1)
    expect(lead.decisions.total).toBe(1)

    // 영업: 초안 ADR은 안 보이고(기술 신호도 없음) 리뷰는 진행 모양, AI 요청은 남의 것이라 안 보인다
    const salesView = await overview(sales, project.id)
    expect(salesView.decisions.total).toBe(0)
    expect(salesView.technologies).toEqual([])
    expect(salesView.gates[0]?.reviews).toEqual([
      expect.objectContaining({ code: review, progressOnly: true }),
    ])
    expect(salesView.ai.total).toBe(0)
    expect(salesView.health.signals.map((s) => s.key)).toEqual(['gate_overdue', 'gate_due_soon'])

    await call('get', `/projects/${project.id}/overview`, airTA).expect(404)
    await call('get', '/projects/not-a-uuid/overview', admin).expect(404)

    // 목록: 건강(위험 먼저)·단계·건강 필터·요약, 기존 질의 유지
    const items = await list(admin)
    expect(items.map((i) => i.code)).toEqual(['NGB', 'QUIET'])
    expect(items[0]?.summary).toMatchObject({
      health: { level: 'risk' },
      nextGate: { name: '착수', overdue: true },
      counts: { adrs: 1, reviews: 1 },
    })
    expect((await list(admin, '?health=ok')).map((i) => i.code)).toEqual(['QUIET'])
    expect((await list(admin, '?phase=design')).map((i) => i.code)).toEqual(['NGB'])
    expect((await list(admin, '?sort=name')).map((i) => i.code)).toEqual(['QUIET', 'NGB'])
    expect((await list(admin, '?q=quiet')).map((i) => i.code)).toEqual(['QUIET'])
    expect(await list(admin, '?division=AIR')).toEqual([])
    expect(await list(airTA)).toEqual([])
    await call('get', '/projects?health=bad', admin).expect(400)
    const page = (await call('get', '/projects?limit=1&page=2', admin).expect(200)).body as {
      total: number
      items: ListItem[]
    }
    expect(page).toMatchObject({
      total: 2,
      items: [{ code: 'QUIET' }],
      facets: { health: { risk: 1, watch: 0, ok: 1 }, phase: { design: 1, planning: 1, build: 0 } },
    })
    expect(quiet.id).toBeTruthy()
  })
})
