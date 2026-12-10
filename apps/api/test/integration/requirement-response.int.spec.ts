import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { InlineRunner } from '../../src/modules/advisor/infrastructure/inline-runner.js'
import { ScriptedModel } from '../../src/modules/advisor/infrastructure/scripted-model.js'
import { pdf } from '../fixtures/advisor/documents.js'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { principleV2Rest } from '../support/principle-fields.js'
import { createUser, type TestUser } from '../support/session.js'

type Response = {
  goal: string
  strategies: { title: string; detail: string }[]
  tasks: { title: string; detail: string }[]
  risks: { risk: string; mitigation: string }[]
}
type Version = { etag: string; actionable: { response: Response } | null }

const EMPTY: Response = { goal: '', strategies: [], tasks: [], risks: [] }

const RESPONSE: Response = {
  goal: ' 오픈일 역산 Wave 전환 ',
  strategies: [
    { title: '일정 중심 전환', detail: '오픈일에서 거꾸로 계획' },
    { title: '', detail: '' },
  ],
  tasks: [{ title: '분석·설계', detail: '2개월' }],
  risks: [{ risk: '동시 진행 부하', mitigation: 'Wave별 전담팀' }],
}

describe('요구사항 원칙의 대응 전략 (061)', () => {
  let t: TestApp
  let runner: InlineRunner
  let scripted: ScriptedModel
  let storageDir: string
  let admin: TestUser
  let finTA: TestUser
  let finTA2: TestUser
  let finSales: TestUser
  let sli: string
  let projectId: string

  const call = (method: 'get' | 'post' | 'patch', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)

  const version = async (code: string, no = 1) =>
    (await call('get', `/principles/${code}/versions/${no}`, finTA).expect(200)).body as Version

  const stored = async (code: string) =>
    (
      await ownerDb().artifactVersion.findFirstOrThrow({
        where: { artifact: { code } },
        orderBy: { versionNo: 'desc' },
        select: { body: true },
      })
    ).body as Record<string, unknown>

  async function create(name: string, scope: Record<string, unknown>, extra: Record<string, unknown> = {}) {
    return (
      (
        await call('post', '/principles', finTA)
          .send({ area: 'TA', name, scope, statement: '전환한다', ...principleV2Rest, ...extra })
          .expect(201)
      ).body as { code: string }
    ).code
  }

  async function approve(code: string, no = 1) {
    await call('post', `/principles/${code}/versions/${no}/review-request`, finTA)
      .send({ reviewerIds: [finTA2.id] })
      .expect(201)
    await call('post', `/principles/${code}/versions/${no}/decisions`, finTA2)
      .send({ decision: 'approve' })
      .expect(200)
  }

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), 'tig-response-'))
    t = await createTestApp({
      AI_PROVIDER: 'scripted',
      OBJECT_STORAGE: 'local',
      LOCAL_STORAGE_DIR: storageDir,
    })
    runner = t.app.get(InlineRunner)
    scripted = t.app.get(ScriptedModel)
    await resetDatabase()
    await ownerDb().aiSettings.upsert({
      where: { id: 1 },
      update: { dailyLimit: 20, enabled: true },
      create: { id: 1 },
    })
    admin = await createUser({ name: '관리자', grants: [{ role: 'admin' }] })
    finTA = await createUser({ name: 'TA1', grants: [{ role: 'architect', division: 'FIN', area: 'TA' }] })
    finTA2 = await createUser({ name: 'TA2', grants: [{ role: 'architect', division: 'FIN', area: 'TA' }] })
    finSales = await createUser({ name: '영업', grants: [{ role: 'sales', division: 'FIN' }] })
    sli = (
      (await call('post', '/clients', finTA).send({ divisionCode: 'FIN', name: '삼성생명' }).expect(201))
        .body as { id: string }
    ).id
    projectId = (
      (
        await call('post', '/projects', admin)
          .send({ divisionCode: 'FIN', code: 'EOS', name: '현대화', clientId: sli })
          .expect(201)
      ).body as { id: string }
    ).id
  })
  afterAll(async () => {
    await t.close()
    await rm(storageDir, { recursive: true, force: true })
  })

  it('요구사항 원칙만 저장하고(빈 행 제거), 이름·범위가 바뀌면 지운다. 기존 본문은 빈 것으로 읽힌다', async () => {
    const code = await create(
      '[REQ-INF-001] 오픈일정',
      { kind: 'clients', ids: [sli] },
      { response: RESPONSE },
    )
    const v = await version(code)
    expect(v.actionable?.response).toEqual({
      goal: '오픈일 역산 Wave 전환',
      strategies: [{ title: '일정 중심 전환', detail: '오픈일에서 거꾸로 계획' }],
      tasks: [{ title: '분석·설계', detail: '2개월' }],
      risks: [{ risk: '동시 진행 부하', mitigation: 'Wave별 전담팀' }],
    })

    // 이름에서 번호를 빼면 요구사항 원칙이 아니다 → 저장 때 지운다
    await call('patch', `/principles/${code}/versions/1`, finTA)
      .set('If-Match', v.etag)
      .send({ name: '오픈일정' })
      .expect(200)
    const renamed = await version(code)
    expect(renamed.actionable?.response).toEqual(EMPTY)
    expect('response' in (await stored(code))).toBe(false)

    // 부문 범위 원칙은 대응 전략을 받아도 저장하지 않는다
    const division = await create(
      '[REQ-9] 부문',
      { kind: 'divisions', codes: ['FIN'] },
      { response: RESPONSE },
    )
    expect((await version(division)).actionable?.response).toEqual(EMPTY)
    expect('response' in (await stored(division))).toBe(false)

    // 상한 넘으면 400
    await call('post', '/principles', finTA)
      .send({
        area: 'TA',
        name: '[REQ-10] 길다',
        scope: { kind: 'clients', ids: [sli] },
        statement: '전환한다',
        ...principleV2Rest,
        response: { ...RESPONSE, goal: 'g'.repeat(301) },
      })
      .expect(400)
  })

  it('요구사항 원칙은 요구사항 문장과 세부 요구사항만 있으면 검토를 요청할 수 있다(062)', async () => {
    const bare = async (name: string, scope: Record<string, unknown>, dos: string[]) =>
      (
        (
          await call('post', '/principles', finTA)
            .send({ area: 'TA', name, scope, statement: '오픈 일정에 맞춰 전환한다', dos })
            .expect(201)
        ).body as { code: string }
      ).code
    const request = (code: string, status: number) =>
      call('post', `/principles/${code}/versions/1/review-request`, finTA)
        .send({ reviewerIds: [finTA2.id] })
        .expect(status)
    const empty = await bare('[REQ-5] 오픈 일정', { kind: 'clients', ids: [sli] }, [])
    const res = await request(empty, 400)
    expect((res.body as { errors: { field: string }[] }).errors.map((e) => e.field)).toEqual(['dos'])
    await request(await bare('[REQ-6] 오픈 일정', { kind: 'clients', ids: [sli] }, ['분석 2개월']), 201)
    // 일반 원칙은 그대로 모든 필수 구역
    await request(await bare('오픈 일정', { kind: 'clients', ids: [sli] }, ['분석 2개월']), 400)
  })

  it('제안 초안은 승인된 대응 전략만 받고, 요구사항에 원칙 인용을 단다', async () => {
    // REQ-2(각본의 '오픈 일정 준수', 사업관리)에 대응 전략을 승인한다
    const approved = await create(
      '[REQ-2] 오픈 일정 준수',
      { kind: 'clients', ids: [sli] },
      { response: RESPONSE },
    )
    await approve(approved)
    // 초안 상태 대응 전략은 넣지 않는다
    await create(
      '[REQ-3] 감사 로그',
      { kind: 'clients', ids: [sli] },
      { response: { ...EMPTY, goal: '초안 목표는 들어가면 안 된다' } },
    )

    const bytes = Buffer.from(pdf(['RFP 1쪽: 가용성 99.9%와 오픈 일정 준수']))
    const { id: doc, uploadUrl } = (
      await call('post', `/projects/${projectId}/documents`, finTA)
        .send({
          kind: 'rfp',
          title: 'RFP',
          fileName: 'rfp.pdf',
          mediaType: 'pdf',
          sizeBytes: bytes.byteLength,
        })
        .expect(201)
    ).body as { id: string; uploadUrl: string }
    await t
      .http()
      .put(uploadUrl)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', finTA.cookie)
      .set('Content-Type', 'application/octet-stream')
      .send(bytes)
      .expect(204)
    await call('post', `/projects/${projectId}/documents/${doc}/confirm`, finTA).expect(200)

    const { id } = (
      await call('post', '/advisor/requests', finSales)
        .send({
          kind: 'proposal',
          stage: 'proposal',
          projectCode: 'FIN/EOS',
          projectDocuments: [{ id: doc, sendMode: 'masked_text', confirmedUnmasked: false }],
        })
        .expect(202)
    ).body as { id: string }
    await runner.settle()
    const view = (await call('get', `/advisor/requests/${id}/proposal`, finSales).expect(200)).body as {
      outline: { requirements: { id: string; technical: boolean; response: string | null }[] }
    }
    const req = (rid: string) => view.outline.requirements.find((r) => r.id === rid)
    expect(req('REQ-2')).toMatchObject({ technical: true, response: `${approved}@v1` })
    expect(req('REQ-1')?.response).toBeNull()
    expect(req('REQ-3')?.response).toBeNull()

    const texts = (tool: string) =>
      scripted.calls
        .filter((c) => c.submitTool === tool)
        .flatMap((c) => c.parts)
        .flatMap((p) => (p.type === 'text' ? [p.text] : []))
        .join('\n')
    for (const tool of ['submit_outline', 'submit_section', 'submit_proposal_findings']) {
      const text = texts(tool)
      expect(text).toContain('<responses>')
      expect(text).toContain(`## REQ-2 오픈 일정 준수 ⟦${approved}@v1⟧`)
      expect(text).toContain('- 위험: 동시 진행 부하 → 대응: Wave별 전담팀')
      expect(text).not.toContain('초안 목표는 들어가면 안 된다')
    }
  })
})
