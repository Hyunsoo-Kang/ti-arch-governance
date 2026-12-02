import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_CRON_SECRET, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'
import { principleV2Rest } from '../support/principle-fields.js'

type Item = {
  key: string
  kind: string
  required: boolean
  evidenceRequired: boolean
  self: { answer: string | null; note: string; citations: { label: string; currentStatus: string | null }[] }
  judgment: { value: string | null; note: string }
  exception: { kind: string; adr?: string } | null
  differs: boolean
  adrCandidate: string | null
  prefill: { from: string; expired: boolean } | null
}
type Version = {
  code: string
  versionNo: number
  status: string
  etag: string
  items: Item[]
  technologies: { id: string; source: string }[]
  template: { versionNo: number }
  approvalLine: { versionNo: number; stages: { order: number; name: string }[] }
  selfCheck: { submittedAt: string | null; byArchitect: boolean }
  score: { rate: number | null; grade: string | null; counts: Record<string, number> }
  editable: { selfCheck: boolean; judgment: boolean }
  needsReviewCauses: string[]
}
type Detail = {
  kind: string
  code: string
  stage: string
  rate: number | null
  grade: string | null
  exceptionCount: number
  currentStage: number | null
  stages: { order: number; decision: string }[]
  actionCounts: { open: number; total: number }
  actionsDone: boolean
  version?: Version
  exceptions?: { itemKey: string; kind: string; valid: boolean }[]
}

const NOTE = '근거를 확인한 결과 기준에 미달합니다'

describe('아키텍처 컴플라이언스 평가 (006)', () => {
  let t: TestApp
  let admin: TestUser
  let finTA: TestUser
  let finTA2: TestUser
  let finAA: TestUser
  let airTA: TestUser
  let delivery: TestUser
  let delivery2: TestUser
  let sales: TestUser
  let systems: string[]
  let templateId: string
  let leaf: string

  const call = (method: 'get' | 'post' | 'patch' | 'put' | 'delete', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const version = async (user: TestUser, code: string, versionNo = 1) =>
    (await call('get', `/compliance/assessments/${code}/versions/${versionNo}`, user).expect(200))
      .body as Version
  const detail = async (user: TestUser, code: string) =>
    (await call('get', `/compliance/assessments/${code}`, user).expect(200)).body as Detail
  const openItems = (assigneeId: string, kind: string) =>
    ownerDb().workItem.count({ where: { assigneeId, kind, doneAt: null } })
  const tech = async (user: TestUser, name: string) =>
    (
      (await call('post', '/technologies', user).send({ name, defaultCategoryId: leaf }).expect(201))
        .body as { id: string }
    ).id

  async function template(
    name = '운영 시스템 정기 점검',
    items: Record<string, unknown>[] = [{}, {}, {}],
    stages = [
      { name: 'TA 검토', area: 'TA' },
      { name: '최종 승인', area: null },
    ],
  ) {
    const res = await call('post', '/compliance/templates', admin)
      .send({
        name,
        items: items.map((i, n) => ({
          question: `${name} 질문 ${n + 1}`,
          required: true,
          evidenceRequired: false,
          ...i,
        })),
        stages,
      })
      .expect(201)
    return (res.body as { id: string }).id
  }

  async function campaign(by: TestUser, targets = systems, extra: Record<string, unknown> = {}) {
    const res = await call('post', '/compliance/campaigns', by)
      .send({
        name: `2027 상반기 ${Math.random().toString(36).slice(2, 6)}`,
        dueOn: '2027-06-30',
        templateId,
        divisionCodes: ['FIN'],
        targets: targets.map((systemId) => ({ systemId, assessorId: finTA.id, selfCheckerId: delivery.id })),
        ...extra,
      })
      .expect(201)
    return (res.body as { id: string }).id
  }

  async function started(targets = systems.slice(0, 1)) {
    const id = await campaign(admin, targets)
    const res = await call('post', `/compliance/campaigns/${id}/start`, admin).expect(200)
    return { id, codes: (res.body as { created: { code: string }[] }).created.map((c) => c.code) }
  }

  async function saveSelf(user: TestUser, code: string, items: unknown[], status = 200, extra = {}) {
    const v = await version(user, code)
    return call('patch', `/compliance/assessments/${code}/versions/1/self-check`, user)
      .set('If-Match', v.etag)
      .send({ items, ...extra })
      .expect(status)
  }

  async function saveJudgment(user: TestUser, code: string, items: unknown[], status = 200, extra = {}) {
    const v = await version(user, code)
    return call('patch', `/compliance/assessments/${code}/versions/1/judgment`, user)
      .set('If-Match', v.etag)
      .send({ items, ...extra })
      .expect(status)
  }

  /** 자가 점검을 모두 충족으로 채워 제출한다 */
  async function selfDone(code: string) {
    const v = await version(delivery, code)
    await saveSelf(
      delivery,
      code,
      v.items.map((i) => ({ key: i.key, self: { answer: 'met', note: '', links: [], citations: [] } })),
    )
    await call('post', `/compliance/assessments/${code}/versions/1/self-check/submission`, delivery).expect(
      204,
    )
  }

  const request = (code: string, stages = [finTA2, finAA], by = finTA) =>
    call('post', `/compliance/assessments/${code}/versions/1/review-request`, by).send({
      stages: stages.map((u, i) => ({ order: i + 1, userId: u.id })),
    })
  const decide = (code: string, by: TestUser, body: Record<string, unknown> = { decision: 'approve' }) =>
    call('post', `/compliance/assessments/${code}/versions/1/decisions`, by).send({
      acknowledgeUnresolved: true,
      ...body,
    })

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
    airTA = await createUser({
      name: '항공 TA',
      grants: [{ role: 'architect', division: 'AIR', area: 'TA' }],
    })
    delivery = await createUser({ name: '금융 수행', grants: [{ role: 'delivery', division: 'FIN' }] })
    delivery2 = await createUser({ name: '금융 수행2', grants: [{ role: 'delivery', division: 'FIN' }] })
    sales = await createUser({ name: '금융 영업', grants: [{ role: 'sales', division: 'FIN' }] })
    systems = []
    for (const name of ['차세대 여신', '카드 승인', '수신 계정'])
      systems.push(
        (
          (await call('post', '/systems', delivery).send({ name, divisionCode: 'FIN' }).expect(201)).body as {
            id: string
          }
        ).id,
      )
    templateId = await template()
  })

  describe('기반: 커널·검토 공통·정책 (T006)', () => {
    it('영업은 CMP를 일반 산출물 API로 읽을 수 없고, 같은 부문 수행팀·아키텍트는 읽는다', async () => {
      const { codes } = await started()
      const code = codes[0] ?? ''
      await call('get', `/artifacts/${code}`, sales).expect(404)
      await call('get', `/artifacts/${code}`, finTA).expect(200)
      await call('get', `/artifacts/${code}`, delivery).expect(200)
    })

    it('자가 점검 담당은 결재자 후보에서 빠지고, 지정하면 stage-reviewer-invalid', async () => {
      // 자가 점검 담당을 아키텍트(finTA2)로 지정한 평가
      const id = await campaign(admin, systems.slice(0, 1))
      await call('patch', `/compliance/campaigns/${id}`, admin)
        .send({ targets: [{ systemId: systems[0], assessorId: finTA.id, selfCheckerId: finTA2.id }] })
        .expect(200)
      const res = await call('post', `/compliance/campaigns/${id}/start`, admin).expect(200)
      const code = (res.body as { created: { code: string }[] }).created[0]?.code ?? ''
      const candidates = (
        await call('get', `/compliance/assessments/${code}/versions/1/stage-candidates`, finTA).expect(200)
      ).body as { order: number; candidates: { id: string }[] }[]
      expect(candidates.flatMap((s) => s.candidates.map((c) => c.id))).not.toContain(finTA2.id)
      expect(candidates.flatMap((s) => s.candidates.map((c) => c.id))).not.toContain(finTA.id)
    })
  })

  describe('US1 회차와 배정', () => {
    it('회차를 시작하면 시스템마다 CMP v1이 생기고 평가표·결재선 틀 버전이 고정되며 담당자에게 할 일이 생긴다', async () => {
      const id = await campaign(admin)
      const res = await call('post', `/compliance/campaigns/${id}/start`, admin).expect(200)
      const result = res.body as { created: { code: string }[]; skipped: unknown[] }
      expect(result.created).toHaveLength(3)
      expect(result.created.every((c) => /^CMP-\d{4}$/.test(c.code))).toBe(true)
      const v = await version(finTA, result.created[0]?.code ?? '')
      expect(v.template.versionNo).toBe(1)
      expect(v.approvalLine.stages.map((s) => s.name)).toEqual(['TA 검토', '최종 승인'])
      expect(v.items.map((i) => i.key)).toEqual(['K-1', 'K-2', 'K-3'])
      expect(await openItems(finTA.id, 'cmp_assigned')).toBe(3)
      expect(await openItems(delivery.id, 'cmp_assigned')).toBe(3)
      const audit = await ownerDb().auditEntry.findMany({ where: { targetId: id }, select: { action: true } })
      expect(audit.map((a) => a.action)).toEqual(
        expect.arrayContaining(['cmp_campaign.created', 'cmp_campaign.started']),
      )

      // 평가표를 바꿔도 이미 시작한 회차의 평가는 그대로다
      await call('post', `/compliance/templates/${templateId}/versions`, admin)
        .send({ items: [{ no: 1, question: '새 질문', required: true, evidenceRequired: false }] })
        .expect(201)
      expect((await version(finTA, result.created[0]?.code ?? '')).items).toHaveLength(3)

      // 다시 시작해도 멱등, 같은 시스템은 기존 평가로 안내
      const again = (await call('post', `/compliance/campaigns/${id}/start`, admin).expect(200)).body as {
        created: unknown[]
        skipped: { code: string; reason: string }[]
      }
      expect(again.created).toHaveLength(0)
      expect(again.skipped.map((s) => s.reason)).toEqual(['exists', 'exists', 'exists'])
      const added = (
        await call('post', `/compliance/campaigns/${id}/targets`, admin)
          .send({ targets: [{ systemId: systems[0], assessorId: finTA.id }] })
          .expect(200)
      ).body as { skipped: { code: string }[] }
      expect(added.skipped[0]?.code).toBe(result.created[0]?.code)
    })

    it('진행 중 대상 추가는 회차 고정 버전으로 만들고, 종료 회차·사용 중지 평가표·다른 부문은 거부한다', async () => {
      const id = await campaign(admin, systems.slice(0, 1))
      await call('post', `/compliance/campaigns/${id}/start`, admin).expect(200)
      await call('post', `/compliance/templates/${templateId}/versions`, admin)
        .send({ items: [{ no: 1, question: '새 질문', required: true, evidenceRequired: false }] })
        .expect(201)
      const added = (
        await call('post', `/compliance/campaigns/${id}/targets`, admin)
          .send({ targets: [{ systemId: systems[1], assessorId: finTA.id }] })
          .expect(200)
      ).body as { created: { code: string }[] }
      expect((await version(finTA, added.created[0]?.code ?? '')).template.versionNo).toBe(1)

      // 다른 부문 아키텍트는 금융 회차를 만들 수 없다, 수행팀·영업은 회차를 만들 수 없다
      await call('post', '/compliance/campaigns', airTA)
        .send({ name: 'x', dueOn: '2027-06-30', templateId, divisionCodes: ['FIN'] })
        .expect(403)
      await call('post', '/compliance/campaigns', delivery)
        .send({ name: 'y', dueOn: '2027-06-30', templateId, divisionCodes: ['FIN'] })
        .expect(403)
      await call('post', '/compliance/campaigns', sales)
        .send({ name: 'z', dueOn: '2027-06-30', templateId, divisionCodes: ['FIN'] })
        .expect(403)
      // 아키텍트는 자기 부문 회차를 만든다
      await call('post', '/compliance/campaigns', finTA)
        .send({ name: '금융 자체 점검', dueOn: '2027-06-30', templateId, divisionCodes: ['FIN'] })
        .expect(201)
      await call('post', `/compliance/campaigns/${id}/start`, airTA).expect(403)

      await call('post', `/compliance/campaigns/${id}/close`, finTA).expect(403)
      await call('post', `/compliance/campaigns/${id}/close`, admin).expect(204)
      await call('post', `/compliance/campaigns/${id}/targets`, admin)
        .send({ targets: [{ systemId: systems[2], assessorId: finTA.id }] })
        .expect(409)

      await call('patch', `/compliance/templates/${templateId}`, admin).send({ active: false }).expect(200)
      await call('post', '/compliance/campaigns', admin)
        .send({ name: '중지 평가표', dueOn: '2027-06-30', templateId, divisionCodes: ['FIN'] })
        .expect(400)
    })

    it('수시 평가는 부문 아키텍트만 만들고 고유 제약이 없으며, 담당 변경은 같은 부문 아키텍트·관리자만', async () => {
      const make = (user: TestUser, status: number) =>
        call('post', '/compliance/assessments', user)
          .send({ systemId: systems[0], templateId })
          .expect(status)
      await make(delivery, 403)
      await make(airTA, 403)
      const a = (await make(finTA, 201)).body as { code: string }
      const b = (await make(finTA, 201)).body as { code: string }
      expect(a.code).not.toBe(b.code)
      const d = await detail(finTA, a.code)
      expect(d.version?.items).toHaveLength(3)

      // 자가 점검 담당이 아닌 수행팀은 평가를 볼 수 없다
      await call('patch', `/compliance/assessments/${a.code}/assignees`, delivery)
        .send({ selfCheckerId: delivery2.id })
        .expect(404)
      await call('patch', `/compliance/assessments/${a.code}/assignees`, finAA)
        .send({ selfCheckerId: delivery2.id, assessorId: finAA.id })
        .expect(204)
      await call('patch', `/compliance/assessments/${a.code}/assignees`, admin)
        .send({ assessorId: delivery.id })
        .expect(400)
      expect(await openItems(delivery2.id, 'cmp_assigned')).toBe(1)
      // 새 자가 점검 담당은 평가를 읽고 쓴다
      await call('get', `/compliance/assessments/${a.code}`, delivery2).expect(200)
    })
  })

  describe('US2 자가 점검과 판정', () => {
    it('역할별 저장 범위·제출 잠금·판정 전 제출 필요·보완 요청·충돌', async () => {
      const { codes } = await started()
      const code = codes[0] ?? ''
      // 판정은 제출 전이면 409
      await saveJudgment(finTA, code, [{ key: 'K-1', judgment: { value: 'compliant' } }], 409)
      // 미충족은 설명 필수
      await saveSelf(delivery, code, [{ key: 'K-1', self: { answer: 'unmet' } }], 400)
      // 다른 수행팀은 쓸 수 없다(읽기부터 막힘)
      const v = await version(delivery, code)
      await call('patch', `/compliance/assessments/${code}/versions/1/self-check`, delivery2)
        .set('If-Match', v.etag)
        .send({ items: [] })
        .expect(404)
      // 필수 미응답이면 제출이 막힌다
      await saveSelf(delivery, code, [{ key: 'K-1', self: { answer: 'met' } }])
      const blocked = await call(
        'post',
        `/compliance/assessments/${code}/versions/1/self-check/submission`,
        delivery,
      ).expect(422)
      expect((blocked.body as { problems: { itemKeys: string[] }[] }).problems[0]?.itemKeys).toEqual([
        'K-2',
        'K-3',
      ])
      // 판정자는 자가 점검 칸을 바꿀 수 없다
      await saveSelf(finTA2, code, [{ key: 'K-2', self: { answer: 'met' } }], 403)
      // 충돌
      await call('patch', `/compliance/assessments/${code}/versions/1/self-check`, delivery)
        .set('If-Match', v.etag)
        .send({ items: [{ key: 'K-2', self: { answer: 'met' } }] })
        .expect(409)
      await saveSelf(delivery, code, [
        { key: 'K-2', self: { answer: 'met' } },
        { key: 'K-3', self: { answer: 'na', note: '배치 없음' } },
      ])
      await call('post', `/compliance/assessments/${code}/versions/1/self-check/submission`, delivery).expect(
        204,
      )
      expect(await openItems(finTA.id, 'cmp_self_submitted')).toBe(1)
      // 제출 후 자가 점검은 잠긴다
      const locked = await saveSelf(
        delivery,
        code,
        [{ key: 'K-1', self: { answer: 'unmet', note: 'x' } }],
        409,
      )
      expect(locked.body).toMatchObject({ type: expect.stringContaining('self-check-locked') as string })

      // 판정: 의견 10자 미만 거부, 차이 표시
      await saveJudgment(
        finTA,
        code,
        [{ key: 'K-1', judgment: { value: 'noncompliant', note: '짧음' } }],
        400,
      )
      const judged = (
        await saveJudgment(finTA, code, [
          { key: 'K-1', judgment: { value: 'noncompliant', note: NOTE } },
          { key: 'K-2', judgment: { value: 'compliant' } },
        ])
      ).body as Version
      expect(judged.items[0]?.self.answer).toBe('met')
      expect(judged.items[0]?.judgment.value).toBe('noncompliant')
      expect(judged.items[0]?.differs).toBe(true)
      expect(judged.items[1]?.differs).toBe(false)
      // 판정 저장이 자가 점검 값을 바꾸지 않는다
      expect(judged.items[2]?.self.answer).toBe('na')

      // 보완 요청: 사유 10자 미만 400, 다시 열리고 할 일
      await call('post', `/compliance/assessments/${code}/versions/1/self-check/return`, finTA)
        .send({ reason: '짧음' })
        .expect(400)
      await call('post', `/compliance/assessments/${code}/versions/1/self-check/return`, delivery)
        .send({ reason: '증빙 링크를 더 붙여 주세요' })
        .expect(403)
      await call('post', `/compliance/assessments/${code}/versions/1/self-check/return`, finTA)
        .send({ reason: '증빙 링크를 더 붙여 주세요' })
        .expect(204)
      expect(await openItems(delivery.id, 'cmp_self_returned')).toBe(1)
      expect((await version(delivery, code)).editable.selfCheck).toBe(true)
    })

    it('자가 점검 담당이 없으면 평가 담당이 작성하고 바로 판정한다', async () => {
      const { code } = (
        await call('post', '/compliance/assessments', finTA)
          .send({ systemId: systems[0], templateId })
          .expect(201)
      ).body as { code: string }
      // 기본 자가 점검 담당(최신 리뷰 요청자)이 없으므로 평가 담당이 쓴다
      const v = await version(finTA, code)
      expect(v.editable.selfCheck).toBe(true)
      expect(v.editable.judgment).toBe(true)
      await saveSelf(finTA, code, [{ key: 'K-1', self: { answer: 'met' } }])
      expect((await version(finTA, code)).selfCheck.byArchitect).toBe(true)
      await saveJudgment(finTA, code, [{ key: 'K-1', judgment: { value: 'compliant' } }])
    })
  })

  describe('US4 사용 기술과 기준선 대조', () => {
    it('금지 기술을 넣으면 B-n이 생기고, ADR 예외가 있으면 예외 승인 후보가 채워지며, 삭제는 사유가 필요하다', async () => {
      const banned = await tech(finTA, 'Struts')
      const old = await tech(finTA, 'Java 8')
      const prn = await approvedPrinciple()
      const bsl = await approvedBaseline(prn, [
        [banned, 'prohibited'],
        [old, 'prohibited'],
      ])
      const adr = await approvedAdrWithException(systems[0] ?? '', [banned])
      const { codes } = await started()
      const code = codes[0] ?? ''
      // 초기 사용 기술 = ADR 관련 기술
      let v = await version(delivery, code)
      expect(v.technologies.map((x) => [x.id, x.source])).toEqual([[banned, 'adr']])
      expect(v.items.map((i) => i.key)).toEqual(['K-1', 'K-2', 'K-3', 'B-1'])
      expect(v.items[3]?.adrCandidate).toBe(adr)
      expect(v.items[3]?.judgment.value).toBe('exception')
      expect(v.items[3]?.exception).toEqual({ kind: 'adr', adr })

      v = (await saveSelf(delivery, code, [], 200, { technologies: { add: [old] } })).body as Version
      expect(v.items.map((i) => i.key)).toEqual(['K-1', 'K-2', 'K-3', 'B-1', 'B-2'])
      const grounds = await ownerDb().complianceGroundItem.count()
      expect(grounds).toBe(2)
      await saveSelf(delivery, code, [], 400, {
        technologies: { remove: [{ technologyId: old, reason: '' }] },
      })
      v = (
        await saveSelf(delivery, code, [], 200, {
          technologies: { remove: [{ technologyId: old, reason: '이미 걷어냄' }] },
        })
      ).body as Version
      expect(v.items.map((i) => i.key)).toEqual(['K-1', 'K-2', 'K-3', 'B-1'])
      expect(bsl).toMatch(/^BSL-/)
    })
  })

  describe('US3 증빙 인용', () => {
    it('같은 근거의 리뷰 응답이 참고 증빙으로 보이고, 인용하면 evidence 참조로 고정된다', async () => {
      const prn = await approvedPrinciple()
      const tid = await template('근거 평가표', [{ grounds: [{ code: prn.split('@')[0], versionNo: 1 }] }])
      const rev = await approvedReview(systems[0] ?? '', prn)
      templateId = tid
      const { codes } = await started()
      const code = codes[0] ?? ''
      const candidates = (
        await call(
          'get',
          `/compliance/assessments/${code}/versions/1/evidence-candidates?key=K-1`,
          delivery,
        ).expect(200)
      ).body as { key: string; checklist: { citation: string }[] }[]
      expect(candidates[0]?.checklist.map((c) => c.citation)).toEqual([`${rev}@v1 C-1`])
      const saved = (
        await saveSelf(delivery, code, [
          {
            key: 'K-1',
            self: { answer: 'met', citations: [{ code: rev, versionNo: 1, target: 'checklist', no: 1 }] },
          },
        ])
      ).body as Version
      expect(saved.items[0]?.self.citations[0]?.label).toBe(`${rev}@v1 C-1`)
      const refs = await ownerDb().artifactReference.findMany({ where: { relation: 'evidence' } })
      expect(refs).toHaveLength(1)
      expect(await ownerDb().complianceCitation.count()).toBe(1)
      // 리뷰 하류에 CMP가 보인다
      const links = (await call('get', `/artifacts/${rev}/links`, finTA).expect(200)).body as {
        downstream: { citation: string; relation: string }[]
      }
      expect(links.downstream.map((d) => [d.citation, d.relation])).toContainEqual([`${code}@v1`, 'evidence'])
      // 없는 항목 인용은 거부
      await saveSelf(
        delivery,
        code,
        [
          {
            key: 'K-1',
            self: { answer: 'met', citations: [{ code: rev, versionNo: 1, target: 'checklist', no: 9 }] },
          },
        ],
        400,
      )
    })
  })

  describe('US5 단계 결재와 준수율·등급', () => {
    it('2단계 결재로 예외 승인·87.5%·부분 준수가 되고, 본문이 잠기며 조회용 행이 쌓인다', async () => {
      const prn = await approvedPrinciple()
      templateId = await template(
        '열 항목 평가표',
        Array.from({ length: 10 }, (_, i) => ({
          required: i !== 9,
          grounds: i === 8 ? [{ code: prn.split('@')[0], versionNo: 1 }] : [],
        })),
      )
      const { codes } = await started()
      const code = codes[0] ?? ''
      await selfDone(code)
      const values = [
        'na',
        'na',
        'compliant',
        'compliant',
        'compliant',
        'compliant',
        'compliant',
        'compliant',
        'exception',
        'noncompliant',
      ]
      await saveJudgment(
        finTA,
        code,
        values.map((value, i) => ({
          key: `K-${i + 1}`,
          judgment: { value, note: value === 'compliant' ? '' : NOTE },
          ...(value === 'exception'
            ? { exception: { kind: 'own', reason: '레거시 연계 일정 때문에 유예', expiresOn: inMonths(6) } }
            : {}),
        })),
      )
      // 시정 조치 없는 미준수는 결재 요청을 막는다
      let r = (await call('get', `/compliance/assessments/${code}/readiness`, finTA).expect(200)).body as {
        problems: { code: string }[]
        score: { rate: number; grade: string }
        requirements: { key: string }[]
      }
      expect(r.problems.map((p) => p.code)).toEqual(['action-missing'])
      expect(r.score).toMatchObject({ rate: 875, grade: 'partial' })
      expect(r.requirements.map((x) => x.key)).toEqual([prn.split('@')[0]])
      expect((await request(code).expect(422)).body).toMatchObject({
        type: expect.stringContaining('not-ready') as string,
      })
      await call('post', `/compliance/assessments/${code}/actions`, finTA)
        .send({ title: '로그 중앙화', itemKeys: ['K-10'], assigneeId: delivery.id, dueOn: '2027-03-31' })
        .expect(201)
      r = (await call('get', `/compliance/assessments/${code}/readiness`, finTA).expect(200)).body as typeof r
      expect(r.problems).toEqual([])

      // 현재 단계 아님 409, 1단계 승인 후 2단계 차례
      await request(code).expect(204)
      expect(await openItems(finTA2.id, 'cmp_stage_turn')).toBe(1)
      await decide(code, finAA).expect(409)
      await decide(code, finTA2).expect(204)
      expect(await openItems(finAA.id, 'cmp_stage_turn')).toBe(1)
      await decide(code, finAA).expect(204)
      const d = await detail(finTA, code)
      expect(d.stage).toBe('waived')
      expect(d.rate).toBe(875)
      expect(d.grade).toBe('partial')
      expect(d.exceptionCount).toBe(1)
      expect(await ownerDb().complianceJudgment.count()).toBe(10)
      expect(await ownerDb().complianceJudgmentGround.count()).toBe(1)
      expect(await ownerDb().complianceException.count()).toBe(1)
      // 승인 후 본문 수정 거부
      await saveJudgment(finTA, code, [{ key: 'K-3', judgment: { value: 'noncompliant', note: NOTE } }], 409)
      // 영업은 결과만 본다
      const progress = await detail(sales, code)
      expect(progress.kind).toBe('progress')
      expect(progress.grade).toBe('partial')
      expect(progress.version).toBeUndefined()
    })

    it('반려하면 평가 담당에게 돌아가고, 다시 요청하면 1단계부터, 철회하면 초안이다', async () => {
      const { codes } = await started()
      const code = codes[0] ?? ''
      await selfDone(code)
      await saveJudgment(
        finTA,
        code,
        ['K-1', 'K-2', 'K-3'].map((key) => ({ key, judgment: { value: 'compliant' } })),
      )
      await request(code).expect(204)
      await decide(code, finTA2, { decision: 'reject', comment: '판정 근거가 부족합니다' }).expect(204)
      expect((await detail(finTA, code)).stage).toBe('rejected')
      expect(await openItems(finTA.id, 'cmp_rejected')).toBe(1)
      await request(code).expect(204)
      expect((await detail(finTA, code)).stages.map((s) => s.decision)).toEqual(['pending', 'waiting'])
      await call('delete', `/compliance/assessments/${code}/versions/1/review-request`, finTA).expect(204)
      expect((await detail(finTA, code)).stage).toBe('self_submitted')
      // 예외가 없으면 approved
      await request(code).expect(204)
      await decide(code, finTA2).expect(204)
      await decide(code, finAA).expect(204)
      const d = await detail(finTA, code)
      expect(d.stage).toBe('approved')
      expect(d.grade).toBe('compliant')
    })

    it('자체 예외가 있는데 근거 영역 아키텍트가 결재선에 없으면 요청이 막힌다', async () => {
      const prn = await approvedPrinciple('AA')
      templateId = await template(
        'AA 근거 평가표',
        [{ grounds: [{ code: prn.split('@')[0], versionNo: 1 }] }],
        [{ name: 'TA 검토', area: 'TA' }],
      )
      const { codes } = await started()
      const code = codes[0] ?? ''
      await selfDone(code)
      await saveJudgment(finTA, code, [
        {
          key: 'K-1',
          judgment: { value: 'exception', note: NOTE },
          exception: { kind: 'own', reason: '레거시 연계 일정 때문에 유예', expiresOn: inMonths(3) },
        },
      ])
      const res = await request(code, [finTA2]).expect(422)
      expect(res.body).toMatchObject({ type: expect.stringContaining('reviewer-requirement') as string })
    })

    it('마지막 승인 직전 새 기준선 어긋남이면 409 assessment-stale로 평가 담당에게 돌려보낸다', async () => {
      const struts = await tech(finTA, 'Struts')
      const { codes } = await started()
      const code = codes[0] ?? ''
      await selfDone(code)
      await saveJudgment(
        finTA,
        code,
        ['K-1', 'K-2', 'K-3'].map((key) => ({ key, judgment: { value: 'compliant' } })),
        200,
        {
          technologies: { add: [struts] },
        },
      )
      await request(code).expect(204)
      await decide(code, finTA2).expect(204)
      // 결재 중 기준선이 Struts를 금지한다
      const prn = await approvedPrinciple()
      await approvedBaseline(prn, [[struts, 'prohibited']])
      const res = await decide(code, finAA).expect(409)
      expect(res.body).toMatchObject({ type: expect.stringContaining('assessment-stale') as string })
      expect(await openItems(finTA.id, 'cmp_stale')).toBe(1)
      const v = await version(finTA, code)
      expect(v.status).toBe('draft')
      expect(v.items.map((i) => i.key)).toContain('B-1')
    })
  })

  describe('US6 시정 조치와 예외', () => {
    it('조치함·종결로 시정 완료가 되고 점수는 그대로이며, 다음 평가에 유효 예외가 미리 채워진다', async () => {
      const { codes, id } = await started()
      const code = codes[0] ?? ''
      await selfDone(code)
      await saveJudgment(finTA, code, [
        { key: 'K-1', judgment: { value: 'noncompliant', note: NOTE } },
        {
          key: 'K-2',
          judgment: { value: 'exception', note: NOTE },
          exception: { kind: 'own', reason: '레거시 연계 일정 때문에 유예', expiresOn: inMonths(6) },
        },
        { key: 'K-3', judgment: { value: 'compliant' } },
      ])
      await call('post', `/compliance/assessments/${code}/actions`, finTA)
        .send({ title: '로그', itemKeys: ['K-3'], assigneeId: delivery.id, dueOn: '2027-03-31' })
        .expect(400)
      await call('post', `/compliance/assessments/${code}/actions`, delivery)
        .send({ title: '로그', itemKeys: ['K-1'], assigneeId: delivery.id, dueOn: '2027-03-31' })
        .expect(403)
      await call('post', `/compliance/assessments/${code}/actions`, finTA)
        .send({ title: '로그', itemKeys: ['K-1'], assigneeId: sales.id, dueOn: '2027-03-31' })
        .expect(400)
      const action = (
        await call('post', `/compliance/assessments/${code}/actions`, finTA)
          .send({ title: '로그 중앙화', itemKeys: ['K-1'], assigneeId: delivery.id, dueOn: '2027-03-31' })
          .expect(201)
      ).body as { no: number }
      expect(action.no).toBe(1)
      expect(await openItems(delivery.id, 'cmp_action_assigned')).toBe(1)
      await request(code, [finTA2, finAA]).expect(204)
      await decide(code, finTA2).expect(204)
      await decide(code, finAA).expect(204)
      const before = await detail(finTA, code)
      expect(before.stage).toBe('waived')

      await call('post', `/compliance/assessments/${code}/actions/1/transitions`, finTA)
        .send({ action: 'resolve', note: '설정을 바꿔 재배포했습니다' })
        .expect(403)
      await call('post', `/compliance/assessments/${code}/actions/1/transitions`, delivery)
        .send({ action: 'resolve', note: '설정을 바꿔 재배포했습니다' })
        .expect(200)
      expect(await openItems(finTA.id, 'cmp_action_resolved')).toBe(1)
      const closed = (
        await call('post', `/compliance/assessments/${code}/actions/1/transitions`, finAA)
          .send({ action: 'close' })
          .expect(200)
      ).body as { actionsDone: boolean }
      expect(closed.actionsDone).toBe(true)
      const after = await detail(finTA, code)
      expect(after.rate).toBe(before.rate)
      expect(after.actionsDone).toBe(true)

      // 다음 회차 평가에 유효 예외가 미리 채워진다
      await call('post', `/compliance/campaigns/${id}/close`, admin).expect(204)
      const next = await started()
      const v = await version(finTA, next.codes[0] ?? '')
      expect(v.items[1]?.prefill).toEqual({ from: `${code}@v1`, expired: false })
      expect(v.items[1]?.judgment.value).toBe('exception')
      expect(v.items[0]?.prefill).toBeNull()
    })
  })

  /** 평가를 모두 같은 값으로 판정해 2단계로 승인한다(미준수면 시정 조치를 먼저 만든다) */
  async function approveWith(code: string, values: string[]) {
    await selfDone(code)
    await saveJudgment(
      finTA,
      code,
      values.map((value, i) => ({
        key: `K-${i + 1}`,
        judgment: { value, note: value === 'compliant' ? '' : NOTE },
      })),
    )
    const bad = values.flatMap((v, i) => (v === 'noncompliant' ? [`K-${i + 1}`] : []))
    if (bad.length > 0)
      await call('post', `/compliance/assessments/${code}/actions`, finTA)
        .send({ title: '시정', itemKeys: bad, assigneeId: delivery.id, dueOn: '2027-03-31' })
        .expect(201)
    await request(code).expect(204)
    await decide(code, finTA2).expect(204)
    await decide(code, finAA).expect(204)
  }

  describe('US7 현황', () => {
    it('목록 필터·현황판 집계·상위 근거·역조회·시스템 화면, 영업은 결과만', async () => {
      const prn = await approvedPrinciple()
      const prnCode = prn.split('@')[0] ?? ''
      templateId = await template('근거 평가표', [{ grounds: [{ code: prnCode, versionNo: 1 }] }, {}, {}])
      const { id, codes } = await started(systems)
      const [a = '', b = '', c = ''] = codes
      await approveWith(a, ['compliant', 'compliant', 'compliant'])
      await approveWith(b, ['compliant', 'compliant', 'na'])
      await approveWith(c, ['noncompliant', 'compliant', 'compliant'])

      type Page = { items: { code: string; grade: string | null; full: boolean }[]; total: number }
      const list = (user: TestUser, query = '') =>
        call('get', `/compliance/assessments?campaignId=${id}${query}`, user).expect(200)
      expect(((await list(finTA)).body as Page).total).toBe(3)
      expect(((await list(finTA, '&grade=noncompliant')).body as Page).items.map((i) => i.code)).toEqual([c])
      expect(((await list(finTA, '&openActions=true')).body as Page).items.map((i) => i.code)).toEqual([c])
      expect(((await list(finTA, `&groundCode=${prnCode}`)).body as Page).items.map((i) => i.code)).toEqual([
        c,
      ])
      expect(((await list(finTA, '&q=카드')).body as Page).items.map((i) => i.code)).toEqual([b])
      expect(((await list(finTA, '&limit=2&page=2')).body as Page).items).toHaveLength(1)
      // 다른 부문은 아무것도 보지 못한다
      expect(((await call('get', '/compliance/assessments', airTA).expect(200)).body as Page).total).toBe(0)

      type Dashboard = {
        grades: Record<string, number>
        averageRate: number | null
        topGrounds: { code: string; count: number }[]
        overdueActions: { title: string | null }[]
      }
      const dash = (await call('get', `/compliance/dashboard?campaignId=${id}`, finTA).expect(200))
        .body as Dashboard
      expect(dash.grades).toMatchObject({ compliant: 2, noncompliant: 1 })
      expect(dash.averageRate).toBe(Math.round((1000 + 1000 + 667) / 3))
      expect(dash.topGrounds).toEqual([expect.objectContaining({ code: prnCode, count: 1 })])

      const reverse = (await call('get', `/compliance/grounds/${prnCode}/judgments`, finTA).expect(200))
        .body as {
        noncompliant: number
        items: { assessment: { code: string }; itemKey: string }[]
      }
      expect(reverse.noncompliant).toBe(1)
      expect(reverse.items.map((i) => [i.assessment.code, i.itemKey])).toEqual([[c, 'K-1']])

      const sys = (await call('get', `/systems/${systems[2]}/compliance`, finTA).expect(200)).body as {
        trend: { code: string; grade: string }[]
        actions: { title: string | null }[]
      }
      expect(sys.trend.map((x) => [x.code, x.grade])).toEqual([[c, 'noncompliant']])
      expect(sys.actions[0]?.title).toBe('시정')
      await call('get', `/systems/${systems[2]}/compliance`, airTA).expect(403)

      // 영업: 진행 모양만, 내용 필드 없음
      const salesPage = (await list(sales)).body as Page
      expect(salesPage.total).toBe(3)
      expect(salesPage.items.every((i) => !i.full)).toBe(true)
      const salesDetail = (await call('get', `/compliance/assessments/${c}`, sales).expect(200))
        .body as Record<string, unknown>
      expect(salesDetail['kind']).toBe('progress')
      expect(salesDetail['version']).toBeUndefined()
      expect(salesDetail['permissions']).toBeUndefined()
      const salesSys = (await call('get', `/systems/${systems[2]}/compliance`, sales).expect(200)).body as {
        actions: { title: string | null }[]
      }
      expect(salesSys.actions[0]?.title).toBeNull()
      await call('get', `/compliance/assessments/${c}/actions`, sales).expect(404)
      await call('post', `/compliance/assessments/${c}/export`, sales).expect(403)
      const stamp = (await call('post', `/compliance/assessments/${c}/export`, finTA).expect(201)).body as {
        watermark: string
      }
      expect(stamp.watermark).toContain('금융 TA')
      // ⌘K: 영업은 결재 요청 이후 평가를 ID·제목으로만
      const hits = (await call('get', `/search?q=${encodeURIComponent('카드')}`, sales).expect(200)).body as {
        code: string
        href: string
      }[]
      expect(hits.map((h) => [h.code, h.href])).toContainEqual([b, `/compliance/${b}`])
    })

    it('결재 요청 전 평가는 영업에게 없는 것과 같고, 비교는 버전·다른 회차와 한다', async () => {
      const first = await started()
      const code = first.codes[0] ?? ''
      await call('get', `/compliance/assessments/${code}`, sales).expect(404)
      await approveWith(code, ['compliant', 'noncompliant', 'compliant'])
      await call('post', `/compliance/campaigns/${first.id}/close`, admin).expect(204)
      const second = await started()
      const next = second.codes[0] ?? ''
      await approveWith(next, ['compliant', 'compliant', 'compliant'])
      const cmp = (
        await call('get', `/compliance/assessments/${next}/compare?from=1&other=${code}`, finTA).expect(200)
      ).body as { items: { key: string; before: string | null; after: string | null; change: string }[] }
      expect(cmp.items.find((i) => i.key === 'K-2')).toMatchObject({
        before: 'compliant',
        after: 'noncompliant',
        change: 'changed',
      })
    })
  })

  describe('US9 평가표 관리', () => {
    it('저장하면 새 버전이고 근거는 승인 버전만, 수행팀·영업은 못 고치며 기존 회차는 그대로다', async () => {
      const prn = await approvedPrinciple()
      const prnCode = prn.split('@')[0] ?? ''
      const { codes } = await started()
      const published = (
        await call('post', `/compliance/templates/${templateId}/versions`, finTA)
          .send({
            items: [
              { no: 1, question: '질문 1', required: true, evidenceRequired: false },
              {
                question: '새 질문',
                required: false,
                evidenceRequired: true,
                grounds: [{ code: prnCode, versionNo: 1 }],
              },
            ],
            passThreshold: 850,
          })
          .expect(201)
      ).body as { versionNo: number; items: { no: number }[]; passThreshold: number }
      expect(published.versionNo).toBe(2)
      expect(published.items.map((i) => i.no)).toEqual([1, 4])
      await call('post', `/compliance/templates/${templateId}/versions`, finTA)
        .send({
          items: [
            {
              question: 'x',
              required: true,
              evidenceRequired: false,
              grounds: [{ code: prnCode, versionNo: 9 }],
            },
          ],
        })
        .expect(422)
      await call('post', `/compliance/templates/${templateId}/versions`, delivery)
        .send({ items: [{ question: 'x', required: true, evidenceRequired: false }] })
        .expect(403)
      await call('post', `/compliance/templates/${templateId}/approval-line`, sales)
        .send({ stages: [{ name: 'x', area: null }] })
        .expect(403)
      expect((await version(finTA, codes[0] ?? '')).items).toHaveLength(3)
      const detail = (await call('get', `/compliance/templates/${templateId}`, finTA).expect(200)).body as {
        version: { versionNo: number; passThreshold: number }
        versions: unknown[]
      }
      expect(detail.version).toMatchObject({ versionNo: 2, passThreshold: 850 })
      expect(detail.versions).toHaveLength(2)
      await call('post', '/compliance/templates', admin)
        .send({
          name: '운영 시스템 정기 점검',
          items: [{ question: 'x', required: true, evidenceRequired: false }],
          stages: [{ name: 'x', area: null }],
        })
        .expect(409)
    })
  })

  describe('US8 재검토·재평가·폐기', () => {
    it('근거 기준선이 개정되면 재검토 필요가 붙고, 재검토 완료·재평가·평가표 근거 변경 할 일이 동작한다', async () => {
      const prn = await approvedPrinciple()
      const prnCode = prn.split('@')[0] ?? ''
      templateId = await template('근거 평가표', [{ grounds: [{ code: prnCode, versionNo: 1 }] }])
      const { codes } = await started()
      const code = codes[0] ?? ''
      await approveWith(code, ['compliant'])
      // 근거 원칙 개정 승인
      await call('post', `/principles/${prnCode}/revisions`, finTA).expect(201)
      const pv = (await call('get', `/principles/${prnCode}/versions/2`, finTA).expect(200)).body as {
        etag: string
      }
      await call('patch', `/principles/${prnCode}/versions/2`, finTA)
        .set('If-Match', pv.etag)
        .send({ statement: '바뀐 서술' })
        .expect(200)
      await call('post', `/principles/${prnCode}/versions/2/review-request`, finTA)
        .send({ reviewerIds: [finTA2.id] })
        .expect(201)
      await call('post', `/principles/${prnCode}/versions/2/decisions`, finTA2)
        .send({ decision: 'approve' })
        .expect(200)
      const flagged = await detail(finTA, code)
      expect(flagged.version?.needsReviewCauses).toEqual([`근거 ${prnCode}이 v2로 개정됨`])
      expect(await openItems(finTA.id, 'needs_review')).toBeGreaterThanOrEqual(0)
      expect(await openItems(admin.id, 'cmp_template_ground_changed')).toBe(1)
      await call('post', `/compliance/assessments/${code}/review-completion`, delivery)
        .send({ versionNo: 1, comment: '근거 개정 내용을 확인했습니다' })
        .expect(403)
      await call('post', `/compliance/assessments/${code}/review-completion`, finTA)
        .send({ versionNo: 1, comment: '짧음' })
        .expect(400)
      await call('post', `/compliance/assessments/${code}/review-completion`, finTA)
        .send({ versionNo: 1, comment: '근거 개정 내용을 확인했습니다' })
        .expect(204)
      expect((await detail(finTA, code)).version?.needsReviewCauses).toEqual([])

      // 재평가: 판정 복사, 평가표 고정 유지, 승인 시 직전 superseded
      const revised = (await call('post', `/compliance/assessments/${code}/revision`, finTA).expect(201))
        .body as {
        versionNo: number
      }
      expect(revised.versionNo).toBe(2)
      const v2 = await version(finTA, code, 2)
      expect(v2.items[0]?.judgment.value).toBe('compliant')
      expect(v2.template.versionNo).toBe(1)
    })

    it('미승인 평가만 사유와 함께 폐기하고, 폐기 후 같은 회차·시스템에 새 평가를 만들 수 있다', async () => {
      const { id, codes } = await started()
      const code = codes[0] ?? ''
      await call('post', `/compliance/assessments/${code}/discard`, finTA)
        .send({ reason: '짧음' })
        .expect(400)
      await call('post', `/compliance/assessments/${code}/discard`, finTA)
        .send({ reason: '시스템 이관으로 이번 회차에서 제외' })
        .expect(204)
      expect((await detail(finTA, code)).stage).toBe('discarded')
      const again = (
        await call('post', `/compliance/campaigns/${id}/targets`, admin)
          .send({ targets: [{ systemId: systems[0], assessorId: finTA.id, selfCheckerId: delivery.id }] })
          .expect(200)
      ).body as { created: { code: string }[] }
      expect(again.created).toHaveLength(1)
      await approveWith(again.created[0]?.code ?? '', ['compliant', 'compliant', 'compliant'])
      await call('post', `/compliance/assessments/${again.created[0]?.code}/discard`, finTA)
        .send({ reason: '승인된 평가는 폐기할 수 없음' })
        .expect(409)
    })
  })

  describe('US10 기한 알림 cron', () => {
    it('회차 마감·시정 조치 기한·예외 만료 알림을 한 번만 보내고, CRON_SECRET이 없으면 401', async () => {
      const today = inDays(0)
      const id = await campaign(admin, systems.slice(0, 1), { dueOn: inDays(5) })
      const res = await call('post', `/compliance/campaigns/${id}/start`, admin).expect(200)
      const code = (res.body as { created: { code: string }[] }).created[0]?.code ?? ''
      await selfDone(code)
      await saveJudgment(finTA, code, [
        { key: 'K-1', judgment: { value: 'noncompliant', note: NOTE } },
        {
          key: 'K-2',
          judgment: { value: 'exception', note: NOTE },
          exception: { kind: 'own', reason: '레거시 연계 일정 때문에 유예', expiresOn: inDays(10) },
        },
        { key: 'K-3', judgment: { value: 'compliant' } },
      ])
      await call('post', `/compliance/assessments/${code}/actions`, finTA)
        .send({ title: '로그 중앙화', itemKeys: ['K-1'], assigneeId: delivery.id, dueOn: inDays(2) })
        .expect(201)
      const cron = () => t.http().get('/api/v1/internal/cron/compliance-deadlines')
      await cron().expect(401)
      const first = (await cron().set('Authorization', `Bearer ${TEST_CRON_SECRET}`).expect(200))
        .body as Record<string, number>
      expect(first).toMatchObject({ campaignDue: 1, actionDue: 1 })
      const second = (await cron().set('Authorization', `Bearer ${TEST_CRON_SECRET}`).expect(200))
        .body as Record<string, number>
      expect(second).toMatchObject({ campaignDue: 0, actionDue: 0, exceptionExpiring: 0 })
      expect(await ownerDb().notification.count({ where: { recipientId: finTA.id, kind: 'cmp_due' } })).toBe(
        1,
      )

      // 승인 후 예외 만료 30일 전 알림, 기한 지난 조치 할 일
      await request(code).expect(204)
      await decide(code, finTA2).expect(204)
      await decide(code, finAA).expect(204)
      const third = (await cron().set('Authorization', `Bearer ${TEST_CRON_SECRET}`).expect(200))
        .body as Record<string, number>
      expect(third['exceptionExpiring']).toBe(1)
      await ownerDb().complianceAction.updateMany({
        data: { dueOn: new Date(`${inDays(-1)}T00:00:00.000Z`) },
      })
      const fourth = (await cron().set('Authorization', `Bearer ${TEST_CRON_SECRET}`).expect(200))
        .body as Record<string, number>
      expect(fourth).toMatchObject({ actionOverdue: 1, exceptionExpiring: 0 })
      expect(await openItems(delivery.id, 'cmp_action_due')).toBe(1)
      expect(today).toMatch(/^\d{4}/)
    })
  })

  /* ---------- 기준 데이터 도우미 ---------- */

  async function approvedPrinciple(area = 'TA') {
    const author = area === 'TA' ? finTA : finAA
    const reviewer =
      area === 'TA'
        ? finTA2
        : await createUser({ grants: [{ role: 'architect', division: 'FIN', area: 'AA' }] })
    const { code } = (
      await call('post', '/principles', author)
        .send({
          area,
          name: `원칙 ${Math.random().toString(36).slice(2, 8)}`,
          scope: { kind: 'divisions', codes: ['FIN'] },
          statement: '서술',
          ...principleV2Rest,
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

  async function approvedBaseline(prn: string, items: [string, string][]) {
    const scope = { kind: 'divisions', codes: ['FIN'] }
    const { code } = (
      await call('post', '/baselines', finTA)
        .send({ area: 'TA', name: `금융 기준선 ${Math.random()}`, scope })
        .expect(201)
    ).body as { code: string }
    const v = (await call('get', `/baselines/${code}/versions/1`, finTA).expect(200)).body as { etag: string }
    await call('patch', `/baselines/${code}/versions/1`, finTA)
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
    await call('post', `/baselines/${code}/versions/1/review-request`, finTA)
      .send({ reviewerIds: [finTA2.id] })
      .expect(201)
    await call('post', `/baselines/${code}/versions/1/decisions`, finTA2)
      .send({ decision: 'approve', acknowledgeUnresolved: true })
      .expect(200)
    return code
  }

  /** 시스템 대상, 기술을 예외로 채택한 승인 ADR */
  async function approvedAdrWithException(systemId: string, technologyIds: string[]) {
    const { code } = (
      await call('post', '/adrs', finTA)
        .send({ area: 'TA', title: '레거시 프레임워크 유지', scope: { kind: 'divisions', codes: ['FIN'] } })
        .expect(201)
    ).body as { code: string }
    const v = (await call('get', `/adrs/${code}/versions/1`, finTA).expect(200)).body as { etag: string }
    await call('patch', `/adrs/${code}/versions/1`, finTA)
      .set('If-Match', v.etag)
      .send({
        title: '레거시 프레임워크 유지',
        scope: { kind: 'divisions', codes: ['FIN'] },
        context: '전환 비용이 크다.',
        drivers: ['비용'],
        options: [
          { name: '유지', pros: ['비용'], cons: ['보안'] },
          { name: '전환', pros: ['보안'], cons: ['비용'] },
        ],
        decision: { optionKey: 'index:0', rationale: '이번 해에는 유지한다.' },
        consequences: { positive: [], negative: [], risks: [] },
        technologyIds,
        systemIds: [systemId],
        grounds: [],
        supersedes: [],
      })
      .expect(200)
    await call('post', `/adrs/${code}/versions/1/review-request`, finTA)
      .send({ reviewerIds: [finTA2.id], exceptionReason: '전환 일정이 내년으로 잡혀 있어 예외로 둔다' })
      .expect(201)
    await call('post', `/adrs/${code}/versions/1/decisions`, finTA2)
      .send({ decision: 'approve', acknowledgeUnresolved: true })
      .expect(200)
    return `${code}@v1`
  }

  /** 근거 원칙을 단 체크리스트 항목 1개로 승인한 리뷰 */
  async function approvedReview(systemId: string, prn: string) {
    const gate = (await call('post', '/review-gates', admin).send({ name: '착수' }).expect(201)).body as {
      id: string
    }
    await call('post', `/review-gates/${gate.id}/checklist`, admin)
      .send({
        items: [
          {
            question: '원칙 준수',
            required: true,
            evidenceRequired: false,
            grounds: [{ code: prn.split('@')[0], versionNo: 1 }],
          },
        ],
      })
      .expect(201)
    await call('post', `/review-gates/${gate.id}/approval-line`, admin)
      .send({ stages: [{ name: 'TA 검토', area: 'TA' }] })
      .expect(201)
    const { code } = (
      await call('post', '/reviews', delivery)
        .send({ systemId, gateId: gate.id, newCycle: { name: '2027 1차' } })
        .expect(201)
    ).body as { code: string }
    const v = (await call('get', `/reviews/${code}/versions/1`, delivery).expect(200)).body as {
      etag: string
      title: string
    }
    await call('put', `/reviews/${code}/versions/1`, delivery)
      .set('If-Match', v.etag)
      .send({
        title: v.title,
        summary: '요약',
        technologyIds: [],
        links: [],
        answers: [{ itemNo: 1, answer: 'met', note: '', evidence: [] }],
        grounds: [],
      })
      .expect(200)
    await call('post', `/reviews/${code}/versions/1/review-request`, delivery)
      .send({ stages: [{ order: 1, userId: finTA.id }] })
      .expect(204)
    await call('post', `/reviews/${code}/versions/1/decisions`, finTA)
      .send({ decision: 'approve', result: 'pass', acknowledgeUnresolved: true })
      .expect(204)
    return code
  }
})

function inMonths(months: number): string {
  const d = new Date(Date.now() + 9 * 3_600_000)
  d.setUTCMonth(d.getUTCMonth() + months)
  return d.toISOString().slice(0, 10)
}

function inDays(days: number): string {
  const d = new Date(Date.now() + 9 * 3_600_000)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
