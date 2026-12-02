import { afterAll, beforeAll, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest'
import { JudgeGate } from '../../src/modules/advisor/application/judge-gate.js'
import type { JudgeAnswer, JudgeQuestion } from '../../src/modules/advisor/application/judge.js'
import { InlineRunner } from '../../src/modules/advisor/infrastructure/inline-runner.js'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { divisionId, ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

type Prejudgment = {
  runId: string | null
  model: string | null
  suggestions: { itemKey: string; choice: string; confidence: number; evidenceSupport: number | null }[]
}
type Board = {
  board: {
    overall: number
    conflict: number | null
    dimensions: { key: string; score: number; level: number; uncertain: boolean; explanation: string }[]
  } | null
}

/** 질문 꼴대로 답하는 가짜 판정(실제 TypeSafe 호출 없음) */
function fakeAnswers(questions: Record<string, JudgeQuestion>): Record<string, JudgeAnswer> {
  return Object.fromEntries(
    Object.entries(questions).map(([name, q]): [string, JudgeAnswer] => {
      if (q.type === 'score')
        return [name, { type: 'score', score: q.criteria.length - 2, confidence: 0.4, probabilities: {} }]
      if (q.type === 'choice')
        return [
          name,
          { type: 'choice', choice: 'noncompliant', confidence: 0.82, probabilities: { noncompliant: 0.82 } },
        ]
      return [name, { type: 'noul', noul: 0.25 }]
    }),
  )
}

describe('보정 판정: ADR 점검 점수·컴플라이언스 사전 판정 (011 US3·US4)', () => {
  let t: TestApp
  let runner: InlineRunner
  let gate: MockInstance<JudgeGate['run']>
  let admin: TestUser
  let finTA: TestUser
  let finTA2: TestUser
  let airTA: TestUser
  let delivery: TestUser
  let sales: TestUser

  const call = (method: 'get' | 'post' | 'patch', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)

  beforeAll(async () => {
    t = await createTestApp({ AI_PROVIDER: 'scripted', OBJECT_STORAGE: 'local' })
    runner = t.app.get(InlineRunner)
    gate = vi.spyOn(t.app.get(JudgeGate), 'run')
  })
  afterAll(() => t.close())
  beforeEach(async () => {
    await resetDatabase()
    await ownerDb().aiSettings.upsert({ where: { id: 1 }, update: { enabled: true }, create: { id: 1 } })
    gate.mockReset()
    gate.mockImplementation((_actor, _feature, input) =>
      Promise.resolve({
        model: 'jev-test',
        answers: fakeAnswers(input.questions),
        inputTokens: 10,
        latencyMs: 5,
      }),
    )
    admin = await createUser({ name: '관리자', grants: [{ role: 'admin' }] })
    finTA = await createUser({
      name: '금융 TA',
      grants: [{ role: 'architect', division: 'FIN', area: 'TA' }],
    })
    finTA2 = await createUser({
      name: '금융 TA2',
      grants: [{ role: 'architect', division: 'FIN', area: 'TA' }],
    })
    airTA = await createUser({
      name: '항공 TA',
      grants: [{ role: 'architect', division: 'AIR', area: 'TA' }],
    })
    delivery = await createUser({ name: '금융 수행', grants: [{ role: 'delivery', division: 'FIN' }] })
    sales = await createUser({ name: '금융 영업', grants: [{ role: 'sales', division: 'FIN' }] })
  })

  describe('US3 ADR 점검 기준표 점수', () => {
    async function adrDraft() {
      const scope = { kind: 'divisions', codes: ['FIN'] }
      const { code } = (
        await call('post', '/adrs', finTA).send({ area: 'TA', title: '배치 서버 OS', scope }).expect(201)
      ).body as { code: string }
      const v = (await call('get', `/adrs/${code}/versions/1`, finTA).expect(200)).body as { etag: string }
      await call('patch', `/adrs/${code}/versions/1`, finTA)
        .set('If-Match', v.etag)
        .send({
          title: '배치 서버 OS',
          scope,
          context: '정산 배치 서버의 OS 지원이 끝난다',
          drivers: ['2027년까지 지원'],
          options: [
            { name: 'Rocky Linux', pros: ['무료'], cons: [] },
            { name: 'RHEL', pros: ['지원'], cons: ['비용'] },
          ],
          decision: null,
          consequences: { positive: [], negative: [], risks: [] },
          technologyIds: [],
          systemIds: [],
          grounds: [],
          supersedes: [],
        })
        .expect(200)
      return `${code}@v1`
    }

    it('점검이 끝나면 항목별 점수·가중 평균이 저장되고, 요청을 볼 수 있는 사람만 읽는다', async () => {
      const target = await adrDraft()
      const { id } = (
        await call('post', '/advisor/requests', finTA).send({ kind: 'draft_check', target }).expect(202)
      ).body as { id: string }
      await runner.settle()
      const result = (await call('get', `/advisor/requests/${id}`, finTA).expect(200)).body as {
        status: string
      }
      expect(result.status).toBe('completed')
      const { board } = (await call('get', `/advisor/requests/${id}/scores`, finTA).expect(200)).body as Board
      expect(board?.dimensions.map((d) => d.key)).toEqual([
        'context',
        'drivers',
        'options',
        'rationale',
        'consequences',
        'grounds',
      ])
      // 4단계 중 2(=2/3), 신뢰도 0.4 → 확인 필요
      expect(board?.overall).toBeCloseTo(2 / 3)
      expect(board?.dimensions[0]).toMatchObject({ level: 2, uncertain: true })
      // 기준선 근거가 없으면 충돌 질문을 하지 않는다
      expect(board?.conflict).toBeNull()
      expect(gate).toHaveBeenCalledWith(
        expect.objectContaining({ userId: finTA.id }),
        'adrCheck',
        expect.objectContaining({ divisionIds: [await divisionId('FIN')] }),
      )
      await call('get', `/advisor/requests/${id}/scores`, delivery).expect(404)
    })

    it('판정이 없으면 점검은 그대로 끝나고 점수는 null', async () => {
      gate.mockResolvedValue(null)
      const target = await adrDraft()
      const { id } = (
        await call('post', '/advisor/requests', finTA).send({ kind: 'draft_check', target }).expect(202)
      ).body as { id: string }
      await runner.settle()
      expect(
        ((await call('get', `/advisor/requests/${id}`, finTA).expect(200)).body as { status: string }).status,
      ).toBe('completed')
      expect((await call('get', `/advisor/requests/${id}/scores`, finTA).expect(200)).body).toEqual({
        board: null,
      })
    })
  })

  describe('US4 컴플라이언스 사전 판정', () => {
    async function submittedAssessment() {
      const systemId = (
        (
          await call('post', '/systems', delivery)
            .send({ name: '차세대 여신', divisionCode: 'FIN' })
            .expect(201)
        ).body as { id: string }
      ).id
      const templateId = (
        (
          await call('post', '/compliance/templates', admin)
            .send({
              name: '운영 점검',
              items: [1, 2, 3].map((n) => ({
                question: `질문 ${n}`,
                required: true,
                evidenceRequired: false,
              })),
              stages: [{ name: '최종 승인', area: null }],
            })
            .expect(201)
        ).body as { id: string }
      ).id
      const campaignId = (
        (
          await call('post', '/compliance/campaigns', admin)
            .send({
              name: '2027 상반기',
              dueOn: '2027-06-30',
              templateId,
              divisionCodes: ['FIN'],
              targets: [{ systemId, assessorId: finTA.id, selfCheckerId: delivery.id }],
            })
            .expect(201)
        ).body as { id: string }
      ).id
      const started = (await call('post', `/compliance/campaigns/${campaignId}/start`, admin).expect(200))
        .body as {
        created: { code: string }[]
      }
      const code = started.created[0]?.code ?? ''
      const v = (await call('get', `/compliance/assessments/${code}/versions/1`, delivery).expect(200))
        .body as {
        etag: string
      }
      await call('patch', `/compliance/assessments/${code}/versions/1/self-check`, delivery)
        .set('If-Match', v.etag)
        .send({
          items: [
            { key: 'K-1', self: { answer: 'met', note: '', links: [], citations: [] } },
            {
              key: 'K-2',
              self: { answer: 'met', note: '운영 문서에 적어 두었습니다', links: [], citations: [] },
            },
            { key: 'K-3', self: { answer: 'na', note: '배치 없음', links: [], citations: [] } },
          ],
        })
        .expect(200)
      return code
    }

    it('판정자만 부르고, 제안은 판정을 바꾸지 않으며, 영업·다른 부문은 볼 수 없다', async () => {
      const code = await submittedAssessment()
      const path = `/advisor/compliance/assessments/${code}/versions/1/prejudgment`
      // 자가 점검 제출 전에는 판정할 수 없다
      await call('post', path, finTA).expect(403)
      await call('post', `/compliance/assessments/${code}/versions/1/self-check/submission`, delivery).expect(
        204,
      )

      await call('post', path, delivery).expect(403)
      await call('post', path, sales).expect(404)
      await call('get', path, sales).expect(404)
      await call('post', path, airTA).expect(404)

      const run = (await call('post', path, finTA).expect(200)).body as Prejudgment
      expect(run.model).toBe('jev-test')
      expect(run.suggestions.map((s) => s.itemKey).sort()).toEqual(['K-1', 'K-2', 'K-3'])
      const k2 = run.suggestions.find((s) => s.itemKey === 'K-2')
      expect(k2).toMatchObject({ choice: 'noncompliant', confidence: 0.82, evidenceSupport: 0.25 })
      expect(run.suggestions.find((s) => s.itemKey === 'K-1')?.evidenceSupport).toBeNull()
      expect(gate).toHaveBeenCalledWith(
        expect.objectContaining({ userId: finTA.id }),
        'compliance',
        expect.objectContaining({ divisionIds: [await divisionId('FIN')], purpose: 'compliance' }),
      )

      // 같은 부문 다른 아키텍트도 마지막 제안을 읽는다
      const latest = (await call('get', path, finTA2).expect(200)).body as Prejudgment
      expect(latest.runId).toBe(run.runId)
      expect(latest.suggestions).toHaveLength(3)

      // 판정 값은 그대로(사람이 고른다)
      const version = (await call('get', `/compliance/assessments/${code}/versions/1`, finTA).expect(200))
        .body as {
        items: { judgment: { value: string | null } }[]
      }
      expect(version.items.every((i) => i.judgment.value === null)).toBe(true)
    })

    it('판정이 꺼졌거나 실패하면 503, 저장하지 않는다', async () => {
      const code = await submittedAssessment()
      await call('post', `/compliance/assessments/${code}/versions/1/self-check/submission`, delivery).expect(
        204,
      )
      gate.mockResolvedValue(null)
      const path = `/advisor/compliance/assessments/${code}/versions/1/prejudgment`
      await call('post', path, finTA).expect(503)
      expect(((await call('get', path, finTA).expect(200)).body as Prejudgment).runId).toBeNull()
    })
  })
})
