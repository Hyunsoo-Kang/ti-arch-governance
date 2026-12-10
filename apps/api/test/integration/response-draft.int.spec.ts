import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { principleV2Rest } from '../support/principle-fields.js'
import { createUser, type TestUser } from '../support/session.js'

type Draft = {
  goal: string
  strategies: { title: string; detail: string }[]
  tasks: { title: string; detail: string }[]
  risks: { risk: string; mitigation: string }[]
  notes: string[]
  model: string
  examples: number
}

describe('AI 대응 전략 초안 (069)', () => {
  let t: TestApp
  const call = (method: 'get' | 'post' | 'patch', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const draftOf = (code: string, user: TestUser, versionNo = 1) =>
    call('post', `/advisor/principles/${code}/versions/${versionNo}/response-draft`, user)

  beforeAll(async () => {
    t = await createTestApp({ AI_PROVIDER: 'scripted', OBJECT_STORAGE: 'local' })
  })
  afterAll(() => t.close())
  beforeEach(async () => {
    await resetDatabase()
    await ownerDb().aiDivisionPolicy.deleteMany()
    await ownerDb().aiSettings.upsert({ where: { id: 1 }, update: { enabled: true }, create: { id: 1 } })
  })

  async function setup() {
    const admin = await createUser({ grants: [{ role: 'admin' }] })
    const finTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const finTa2 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const airTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })
    const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
    const sli = (
      (await call('post', '/clients', admin).send({ divisionCode: 'FIN', name: '삼성생명' }).expect(201))
        .body as {
        id: string
      }
    ).id
    const scope = { kind: 'clients', ids: [sli] }
    const create = async (name: string, extra: Record<string, unknown> = {}) =>
      (
        (
          await call('post', '/principles', finTa)
            .send({
              area: 'TA',
              name,
              scope,
              statement: '오픈일정에 맞춰 전환한다',
              ...principleV2Rest,
              ...extra,
            })
            .expect(201)
        ).body as { code: string }
      ).code
    return { admin, finTa, finTa2, airTa, sales, sli, create }
  }

  it('요구사항 원칙 초안을 고칠 수 있는 사람에게 초안을 주고, 저장하지 않으며 감사에 남긴다', async () => {
    const { finTa, airTa, sales, create } = await setup()
    const code = await create('[RQ-001] 오픈일정에 따른 전환', { dos: ['분석 2개월', '전환 6개월'] })

    const draft = (await draftOf(code, finTa).expect(200)).body as Draft
    expect(draft.goal).toContain('[RQ-001] 오픈일정에 따른 전환')
    expect(draft.strategies).toHaveLength(2)
    expect(draft.tasks[0]).toEqual({ title: '현황 분석', detail: '범위와 일정을 확정한다' })
    expect(draft.risks).toEqual([{ risk: '일정 부족', mitigation: '병행 운영으로 완충한다' }])
    expect(draft.examples).toBe(0)

    // 저장하지 않는다
    const v1 = (await call('get', `/principles/${code}/versions/1`, finTa).expect(200)).body as {
      actionable: { response: { goal: string } | null } | null
    }
    expect(v1.actionable?.response?.goal ?? '').toBe('')

    const log = await ownerDb().auditEntry.findFirst({
      where: { action: 'principle.response_drafted', targetId: code },
    })
    expect(log).toMatchObject({
      actorId: finTa.id,
      after: { citation: `${code}@v1`, promptVersion: 'd1', counts: { strategies: 2, tasks: 2, risks: 1 } },
    })

    // 영업은 초안을 볼 수 없다
    await draftOf(code, sales).expect(404)
    await draftOf(code, airTa).expect(404)
    await draftOf(code, finTa, 9).expect(404)
  })

  it('요구사항 원칙이 아니거나 고칠 수 없는 판이면 거부한다', async () => {
    const { finTa, finTa2, create } = await setup()
    const plain = await create('번호 없는 원칙')
    await draftOf(plain, finTa).expect(400)

    const code = await create('[RQ-002] 테스트 계획')
    await call('post', `/principles/${code}/versions/1/review-request`, finTa)
      .send({ reviewerIds: [finTa2.id] })
      .expect(201)
    await call('post', `/principles/${code}/versions/1/decisions`, finTa2)
      .send({ decision: 'approve' })
      .expect(200)
    await draftOf(code, finTa).expect(409)
  })

  it('같은 고객사의 승인된 대응 전략을 참고로 주고, 외부 전송이 막힌 부문·꺼진 AI·한도는 거부한다', async () => {
    const { admin, finTa, finTa2, create } = await setup()
    const approved = await create('[RQ-010] 승인된 요구사항', {
      response: {
        goal: '단계 전환',
        strategies: [{ title: 'Wave 전환', detail: '세 단계' }],
        tasks: [],
        risks: [],
      },
    })
    await call('post', `/principles/${approved}/versions/1/review-request`, finTa)
      .send({ reviewerIds: [finTa2.id] })
      .expect(201)
    await call('post', `/principles/${approved}/versions/1/decisions`, finTa2)
      .send({ decision: 'approve' })
      .expect(200)
    const code = await create('[RQ-011] 새 요구사항')
    const draft = (await draftOf(code, finTa).expect(200)).body as Draft
    expect(draft.examples).toBe(1)
    expect(draft.notes).toEqual(['각본: 같은 고객사 대응 전략을 참고함'])

    await ownerDb().aiDivisionPolicy.create({
      data: {
        divisionId: (await ownerDb().division.findUniqueOrThrow({ where: { code: 'FIN' } })).id,
        externalTransfer: false,
        updatedBy: admin.id,
      },
    })
    const blocked = await draftOf(code, finTa)
    expect(blocked.status).toBeGreaterThanOrEqual(400)
    await ownerDb().aiDivisionPolicy.deleteMany()

    await ownerDb().aiSettings.update({ where: { id: 1 }, data: { enabled: false } })
    expect((await draftOf(code, finTa)).status).toBeGreaterThanOrEqual(400)
    await ownerDb().aiSettings.update({ where: { id: 1 }, data: { enabled: true } })

    await ownerDb().auditEntry.createMany({
      data: Array.from({ length: 30 }, () => ({
        action: 'principle.response_drafted',
        actorId: finTa.id,
        targetType: 'artifact',
        targetId: code,
        traceId: 'test',
      })),
    })
    await draftOf(code, finTa).expect(429)
  })
})
