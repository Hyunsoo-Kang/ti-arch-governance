import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { InlineRunner } from '../../src/modules/advisor/infrastructure/inline-runner.js'
import { pdf } from '../fixtures/advisor/documents.js'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { principleV2Rest } from '../support/principle-fields.js'
import { createUser, type TestUser } from '../support/session.js'

type Citation = { ref: string; verdict: string; reference: boolean }
type Section = {
  key: string
  revision: number
  title: string
  body: string
  status: string
  instruction: string | null
  citations: Citation[]
  technologies: { name: string; version?: string }[]
}
type View = {
  status: string
  projectKey: string
  documents: { id: string; sendMode: string }[]
  outline: {
    requirements: { id: string; technical: boolean; source: string }[]
    concerns: { key: string }[]
    decisions: { key: string }[]
    assumptions: { key: string }[]
  } | null
  sections: Section[]
  matrix: { requirementId: string; status: string; sectionKey: string | null }[]
  matrixCounts: Record<string, number>
  findings: { key: string; kind: string; sectionKey: string | null; citation: string | null }[]
  canRewrite: boolean
}

describe('기술 아키텍처 제안 초안 (054)', () => {
  let t: TestApp
  let runner: InlineRunner
  let storageDir: string
  let admin: TestUser
  let finTA: TestUser
  let finTA2: TestUser
  let finSales: TestUser
  let delivery: TestUser
  let airSales: TestUser
  let projectId: string
  let otherProjectId: string
  let leaf: string
  let prn: string
  let rfp: string
  let contract: string
  let otherRfp: string

  const call = (method: 'get' | 'post' | 'put' | 'patch', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)

  const ask = (user: TestUser, body: Record<string, unknown>) =>
    call('post', '/advisor/requests', user).send({
      kind: 'proposal',
      stage: 'proposal',
      projectCode: 'FIN/EOS',
      ...body,
    })

  const use = (id: string, sendMode = 'masked_text') => ({ id, sendMode, confirmedUnmasked: false })

  const view = async (user: TestUser, id: string, status = 200) => {
    await runner.settle()
    return (await call('get', `/advisor/requests/${id}/proposal`, user).expect(status)).body as View
  }

  const document = async (project: string, kind: string, title: string) => {
    const bytes = Buffer.from(pdf(['RFP 1쪽: 가용성 99.9%와 감사 로그 보관을 요구한다', 'RFP 2쪽: 일정']))
    const { id, uploadUrl } = (
      await call('post', `/projects/${project}/documents`, finTA)
        .send({ kind, title, fileName: 'rfp.pdf', mediaType: 'pdf', sizeBytes: bytes.byteLength })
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
    await call('post', `/projects/${project}/documents/${id}/confirm`, finTA).expect(200)
    return id
  }

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), 'tig-proposal-'))
    t = await createTestApp({
      AI_PROVIDER: 'scripted',
      OBJECT_STORAGE: 'local',
      LOCAL_STORAGE_DIR: storageDir,
    })
    runner = t.app.get(InlineRunner)
    await resetDatabase()
    await ownerDb().aiSettings.upsert({
      where: { id: 1 },
      update: { dailyLimit: 20, enabled: true },
      create: { id: 1 },
    })
    leaf = (
      await ownerDb().taxonomyTerm.findFirstOrThrow({
        where: { scheme: 'tech_category', active: true, parentId: { not: null } },
        orderBy: { code: 'asc' },
      })
    ).id
    admin = await createUser({ name: '관리자', grants: [{ role: 'admin' }] })
    finTA = await createUser({ name: 'TA1', grants: [{ role: 'architect', division: 'FIN', area: 'TA' }] })
    finTA2 = await createUser({ name: 'TA2', grants: [{ role: 'architect', division: 'FIN', area: 'TA' }] })
    finSales = await createUser({ name: '영업', grants: [{ role: 'sales', division: 'FIN' }] })
    delivery = await createUser({ name: '수행', grants: [{ role: 'delivery', division: 'FIN' }] })
    airSales = await createUser({ name: '항공 영업', grants: [{ role: 'sales', division: 'AIR' }] })

    prn = await approvedPrinciple()
    const oracle = (
      (
        await call('post', '/technologies', admin)
          .send({ name: 'Oracle Database', defaultCategoryId: leaf })
          .expect(201)
      ).body as { id: string }
    ).id
    await approvedBaseline(prn, oracle)
    projectId = (
      (
        await call('post', '/projects', admin)
          .send({ divisionCode: 'FIN', code: 'EOS', name: '현대화' })
          .expect(201)
      ).body as { id: string }
    ).id
    otherProjectId = (
      (
        await call('post', '/projects', admin)
          .send({ divisionCode: 'FIN', code: 'ETC', name: '다른 사업' })
          .expect(201)
      ).body as { id: string }
    ).id
    rfp = await document(projectId, 'rfp', 'AI 현대화 RFP')
    contract = await document(projectId, 'contract', '계약서')
    otherRfp = await document(otherProjectId, 'rfp', '다른 RFP')
  })
  afterAll(async () => {
    await t.close()
    await rm(storageDir, { recursive: true, force: true })
  })

  it('영업이 만들면 골격·장·추적표·점검이 나오고, 인용은 검증된다', async () => {
    const { id } = (
      await ask(finSales, {
        projectDocuments: [use(rfp)],
        strategyNote: '차별점: AI 플랫폼 운영 경험',
      }).expect(202)
    ).body as { id: string }
    const done = await view(finSales, id)
    expect(done.status).toBe('completed')
    expect(done.projectKey).toBe('FIN/EOS')
    expect(done.documents).toEqual([expect.objectContaining({ id: rfp, sendMode: 'masked_text' })])
    expect(done.outline?.concerns.map((c) => c.key)).toEqual(['compute', 'data', 'security', 'migration'])
    expect(done.outline?.decisions.map((d) => d.key)).toEqual(['D-1', 'D-2', 'D-3'])
    expect(done.sections.map((s) => [s.key, s.status, s.revision])).toEqual([
      ['overview', 'ready', 1],
      ['compute', 'ready', 1],
      ['data', 'ready', 1],
      ['security', 'ready', 1],
      ['migration', 'ready', 1],
    ])

    // 제약 목록의 원칙 인용은 남고, 없는 인용·없는 쪽·없는 가정은 토큰만 빠진다
    const compute = done.sections.find((s) => s.key === 'compute')
    expect(compute?.body).toContain(`⟦${prn}⟧`)
    expect(compute?.body).toContain('⟦RFP p.1⟧')
    expect(compute?.body).toContain('⟦가정 A-1⟧')
    expect(compute?.body).not.toContain('ADR-9999')
    expect(compute?.body).not.toContain('p.999')
    expect(compute?.body).not.toContain('A-9')
    expect(compute?.body).toContain('컨테이너 플랫폼으로 구성한다')
    expect(compute?.citations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ ref: prn, verdict: 'verified', reference: false }),
        expect.objectContaining({ ref: 'ADR-9999@v1', verdict: 'removed' }),
      ]),
    )

    // 추적표: 다룬 것은 충족, 사업관리는 범위 밖, 아무도 안 다룬 기술 요구사항은 미대응
    expect(done.matrix.map((r) => [r.requirementId, r.status, r.sectionKey])).toEqual([
      ['REQ-1', 'met', 'compute'],
      ['REQ-2', 'out_of_scope', null],
      ['REQ-3', 'unmet', null],
    ])
    expect(done.matrixCounts).toMatchObject({ met: 1, unmet: 1, out_of_scope: 1 })

    // 점검: 기준선(시스템) → 근거 없는 사실(모델) → 미대응(시스템) 순, 키는 F-n
    expect(done.findings.map((f) => [f.key, f.kind, f.sectionKey])).toEqual([
      ['F-1', 'baseline_conflict', 'data'],
      ['F-2', 'uncovered', null],
      ['F-3', 'unsupported_fact', 'compute'],
    ])
    expect(done.findings[0]?.citation).toMatch(/^BSL-TA-\d{4}@v1 #\d+$/)
    expect(done.canRewrite).toBe(true)

    // 확인률: 장마다 마지막 판의 인용 중 지우지 않은 것의 비율(권고와 같은 공식). 이력·상세 머리에 같이 보인다
    const cited = done.sections.flatMap((s) => s.citations)
    const expected = cited.filter((c) => c.verdict !== 'removed').length / cited.length
    const summary = (await call('get', `/advisor/requests/${id}`, finSales).expect(200)).body as {
      verifiedRate: number | null
      citationTotal: number | null
    }
    expect(summary).toMatchObject({ verifiedRate: expected, citationTotal: cited.length })
    const history = (await call('get', '/advisor/requests', finSales).expect(200)).body as {
      items: { id: string; verifiedRate: number | null }[]
    }
    expect(history.items.find((r) => r.id === id)?.verifiedRate).toBe(expected)

    // AI 채팅 맥락: 제안 초안도 보고 있는 권고 칩이 된다(제목에 단계)
    const chip = (await call('get', `/chat/context?kind=advice&ref=${id}`, finSales).expect(200)).body as {
      kind: string
      status: string
      title: string
      transferBlocked: boolean
    }
    expect(chip).toMatchObject({ kind: 'advice', status: 'proposal', transferBlocked: false })
    expect(chip.title).toContain('제안 초안')
    await call('get', `/chat/context?kind=advice&ref=${id}`, airSales).expect(404)

    const audits = await ownerDb().auditEntry.findMany({
      where: { action: 'project_document.sent_to_ai', targetId: rfp },
    })
    expect(audits).toHaveLength(1)
    expect(audits[0]?.after).toMatchObject({ requestId: id, revision: 1, sendMode: 'masked_text' })

    // 볼 수 있는 사람: 요청자, 그 프로젝트의 제안 작성자(부문 아키텍트). 수행팀·다른 부문은 못 본다
    await view(finTA, id)
    await call('get', `/advisor/requests/${id}`, finTA).expect(200)
    await call('get', `/advisor/requests/${id}`, delivery).expect(404)
    await view(delivery, id, 404)
    await view(airSales, id, 404)
  })

  it('AI 사용량 통계가 제안 초안을 종류별로 센다', async () => {
    const day = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
    const m = (await call('get', `/admin/ai/metrics?from=${day}&to=${day}`, admin).expect(200)).body as {
      requests: number
      byKind: { advice: number; draftCheck: number; proposal: number }
    }
    expect(m.byKind.proposal).toBeGreaterThan(0)
    expect(m.byKind.advice + m.byKind.draftCheck + m.byKind.proposal).toBe(m.requests)
  })

  it('만들 권한·문서 검사', async () => {
    await ask(delivery, { projectDocuments: [use(rfp)] }).expect(403)
    await ask(airSales, { projectDocuments: [use(rfp)] }).expect(400)
    await ask(finSales, { projectDocuments: [] }).expect(400)
    await ask(finSales, { projectDocuments: [use(otherRfp)] }).expect(400)
    await ask(finSales, { projectDocuments: [use(contract)] }).expect(400)
    await ask(finSales, { projectDocuments: [use(rfp, 'original')] }).expect(400)
    await ask(finSales, { projectDocuments: [use(rfp)], strategyNote: 'x'.repeat(2_001) }).expect(400)
    await ask(finSales, { projectCode: undefined, projectDocuments: [use(rfp)] }).expect(400)
  })

  it('장 다시 쓰기는 새 판을 만들고 그 장만 다시 점검하며, 내보내기는 토큰을 읽는 꼴로 바꾼다', async () => {
    const { id } = (await ask(finTA, { projectDocuments: [use(rfp)], strategyNote: '두 번째' }).expect(202))
      .body as {
      id: string
    }
    const before = await view(finTA, id)
    expect(before.status).toBe('completed')

    await call('post', `/advisor/requests/${id}/proposal/sections/nope/rewrite`, finTA).send({}).expect(404)
    await call('post', `/advisor/requests/${id}/proposal/sections/compute/rewrite`, delivery)
      .send({})
      .expect(404)
    const started = (
      await call('post', `/advisor/requests/${id}/proposal/sections/compute/rewrite`, finSales)
        .send({ instruction: '쿠버네티스 운영 경험을 강조' })
        .expect(202)
    ).body as { key: string; revision: number }
    expect(started).toEqual({ key: 'compute', revision: 2 })
    const after = await view(finTA, id)
    const compute = after.sections.find((s) => s.key === 'compute')
    expect(compute).toMatchObject({
      revision: 2,
      status: 'ready',
      instruction: '쿠버네티스 운영 경험을 강조',
    })
    expect(after.sections.find((s) => s.key === 'data')?.revision).toBe(1)
    expect(after.findings.map((f) => f.kind).sort()).toEqual(before.findings.map((f) => f.kind).sort())
    expect(
      await ownerDb().auditEntry.count({ where: { action: 'proposal.section_rewritten', targetId: id } }),
    ).toBe(1)

    const md = await call('get', `/advisor/requests/${id}/proposal/export?format=md`, finSales).expect(200)
    expect(md.headers['content-type']).toContain('text/markdown')
    expect(md.text).toMatch(/^# 현대화 기술 아키텍처 제안/)
    expect(md.text).toContain(`(${prn.replace(/@v\d+/, '')})`)
    expect(md.text).toContain('(RFP p.1)')
    expect(md.text).not.toContain('⟦')
    const one = await call(
      'get',
      `/advisor/requests/${id}/proposal/export?format=md&section=data`,
      finSales,
    ).expect(200)
    expect(one.text.match(/^## /gm)).toHaveLength(1)
    const csv = await call('get', `/advisor/requests/${id}/proposal/export?format=csv`, finSales).expect(200)
    expect(csv.text).toContain('REQ-3')
    expect(csv.text).toContain('미대응')
    await call('get', `/advisor/requests/${id}/proposal/export?format=pptx`, finSales).expect(400)
    expect(await ownerDb().auditEntry.count({ where: { action: 'proposal.exported', targetId: id } })).toBe(3)
  })

  async function approvedPrinciple() {
    const { code } = (
      await call('post', '/principles', finTA)
        .send({
          area: 'TA',
          name: '[REQ-INF-016] 클라우드 전환',
          scope: { kind: 'divisions', codes: ['FIN'] },
          statement: '업무 시스템은 클라우드로 전환한다',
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
    return `${code}@v1`
  }

  async function approvedBaseline(ground: string, technologyId: string) {
    const scope = { kind: 'divisions', codes: ['FIN'] }
    const { code } = (
      await call('post', '/baselines', finTA).send({ area: 'TA', name: '금융 DB 기준선', scope }).expect(201)
    ).body as { code: string }
    const v = (await call('get', `/baselines/${code}/versions/1`, finTA).expect(200)).body as { etag: string }
    await call('patch', `/baselines/${code}/versions/1`, finTA)
      .set('If-Match', v.etag)
      .send({
        name: '금융 DB 기준선',
        scope,
        overview: '',
        grounds: [ground],
        base: null,
        items: [{ technologyId, categoryId: leaf, level: 'prohibited', replacementNo: null }],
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
})
