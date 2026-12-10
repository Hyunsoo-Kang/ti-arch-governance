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
  items: {
    key: string
    kind: string
    status: string
    content: string | null
    pending: boolean
    sections: string[]
  }[]
  pendingCount: number
  releases: { number: number; warningTotal: number; note: string }[]
  release: { number: number } | null
}

describe('제안 초안 팔로업 반영과 확정판 (056)', () => {
  let t: TestApp
  let runner: InlineRunner
  let scripted: ScriptedModel
  let storageDir: string
  let admin: TestUser
  let finTA: TestUser
  let finTA2: TestUser
  let finSales: TestUser
  let delivery: TestUser
  let airSales: TestUser
  let projectId: string
  let leaf: string
  let prn: string
  let rfp: string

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
    storageDir = await mkdtemp(join(tmpdir(), 'tig-followup-'))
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
    rfp = await document(projectId, 'rfp', 'AI 현대화 RFP')
  })
  afterAll(async () => {
    await t.close()
    await rm(storageDir, { recursive: true, force: true })
  })

  it('상태 바꾸기 → 반영 대기·영향 장 → 변경 반영 → 확정 → 판 보기·비교·내보내기', async () => {
    const { id } = (await ask(finSales, { projectDocuments: [use(rfp)] }).expect(202)).body as { id: string }
    const start = await view(finSales, id)
    const allKeys = start.sections.map((s) => s.key)
    expect(start.items.map((i) => [i.key, i.status, i.pending])).toEqual([
      ['A-1', 'open', false],
      ['Q-1', 'open', false],
    ])
    // 가정은 본문 토큰으로, 질문은 affects로 영향 장을 잡는다
    expect(start.items.find((i) => i.key === 'A-1')?.sections).toEqual(allKeys)
    expect(start.items.find((i) => i.key === 'Q-1')?.sections).toEqual(['compute'])

    // 회의록에서 찾기: 미확인 항목 후보만, 없는 항목은 버린다. 저장하지 않는다
    const found = (
      await call('post', `/advisor/requests/${id}/proposal/suggest`, finSales)
        .send({ document: use(rfp) })
        .expect(200)
    ).body as { suggestions: { key: string; status: string; content: string | null }[] }
    expect(found.suggestions.map((s) => [s.key, s.status])).toEqual([
      ['A-1', 'changed'],
      ['Q-1', 'answered'],
    ])
    expect((await view(finSales, id)).pendingCount).toBe(0)
    const sent = await ownerDb().auditEntry.findMany({
      where: { action: 'project_document.sent_to_ai', targetId: rfp },
    })
    expect(sent.map((a) => (a.after as { purpose?: string }).purpose ?? null)).toContain('followup')

    const item = (key: string, body: Record<string, unknown>, user = finSales, status = 200) =>
      call('put', `/advisor/requests/${id}/proposal/items/${key}`, user).send(body).expect(status)
    // 확인됨은 본문을 안 바꾼다. 바뀜·답함은 내용이 있어야 하고 반영 대기가 된다
    expect((await item('A-1', { status: 'confirmed' })).body).toMatchObject({
      status: 'confirmed',
      pending: false,
    })
    await item('A-1', { status: 'changed' }, finSales, 400)
    await item('Q-1', { status: 'confirmed', content: 'x' }, finSales, 400)
    await item('A-9', { status: 'confirmed' }, finSales, 404)
    await item('A-1', { status: 'changed', content: '이관은 최근 3년치만', documentId: rfp })
    await item('Q-1', { status: 'answered', content: 'RTO 4시간' }, finTA2)
    await item('A-1', { status: 'confirmed' }, delivery, 404)
    await item('A-1', { status: 'confirmed' }, airSales, 404)
    const changed = await view(finSales, id)
    expect(changed.pendingCount).toBe(2)
    const audits = await ownerDb().auditEntry.findMany({
      where: { action: 'proposal.item_updated', targetId: id },
    })
    expect(audits.length).toBe(3)
    expect(JSON.stringify(audits.map((a) => a.after))).not.toContain('3년치')

    const preview = (
      await call('get', `/advisor/requests/${id}/proposal/apply-preview`, finSales).expect(200)
    ).body as { items: { key: string }[]; suggested: string[]; writing: boolean }
    expect(preview.items.map((i) => i.key)).toEqual(['A-1', 'Q-1'])
    expect(preview.suggested.sort()).toEqual([...allKeys].sort())

    // 확정은 반영 대기가 있으면 막는다
    await call('post', `/advisor/requests/${id}/proposal/releases`, finSales)
      .send({ acknowledgedWarnings: true })
      .expect(409)

    // 반영: 고른 장만 새 판. 확정 사항을 받아 쓰고, 답한 질문 토큰만 남는다
    const started = (
      await call('post', `/advisor/requests/${id}/proposal/apply`, finSales)
        .send({ sections: ['compute', 'data'], instruction: '용량 표도 고친다' })
        .expect(202)
    ).body as { items: string[]; sections: { key: string; revision: number }[] }
    expect(started.sections).toEqual([
      { key: 'compute', revision: 2 },
      { key: 'data', revision: 2 },
    ])
    const applied = await view(finSales, id)
    const compute = applied.sections.find((s) => s.key === 'compute')
    expect(compute).toMatchObject({
      revision: 2,
      status: 'ready',
      instruction: '팔로업 반영: A-1, Q-1 · 용량 표도 고친다',
    })
    expect(compute?.body).toContain('⟦확인 Q-1⟧')
    expect(compute?.body).not.toContain('Q-9')
    expect(applied.sections.find((s) => s.key === 'overview')?.revision).toBe(1)
    expect(applied.pendingCount).toBe(0)
    // 059: 반영 뒤 점검도 확정 사항을 받는다(바뀐 가정을 근거 없는 사실로 짚지 않게)
    const check = scripted.calls.filter((c) => c.submitTool === 'submit_proposal_findings').at(-1)
    const checkText = (check?.parts ?? []).flatMap((p) => (p.type === 'text' ? [p.text] : [])).join('\n')
    expect(checkText).toContain('<confirmed>')
    expect(checkText).toContain('이관은 최근 3년치만')

    // 바뀜 → 확인됨으로 되돌리면 원래대로 다시 써야 하니 다시 대기
    await item('A-1', { status: 'confirmed' })
    expect((await view(finSales, id)).pendingCount).toBe(1)
    await call('post', `/advisor/requests/${id}/proposal/apply`, finSales).send({ sections: [] }).expect(400)
    await call('post', `/advisor/requests/${id}/proposal/apply`, finSales)
      .send({ sections: ['nope'] })
      .expect(400)
    await call('post', `/advisor/requests/${id}/proposal/apply`, finSales)
      .send({ sections: ['overview'] })
      .expect(202)
    expect((await view(finSales, id)).pendingCount).toBe(0)

    // 경고(미대응·기준선 어긋남)가 있으면 확인을 받는다
    const warned = (
      await call('post', `/advisor/requests/${id}/proposal/releases`, finSales)
        .send({ note: '1차 제출본' })
        .expect(409)
    ).body as { warnings: Record<string, number> }
    expect(warned.warnings).toMatchObject({
      unmet: 1,
      conflicts: 1,
      openAssumptions: 0,
      openQuestions: 0,
    })
    const v1 = (
      await call('post', `/advisor/requests/${id}/proposal/releases`, finSales)
        .send({ note: '1차 제출본', acknowledgedWarnings: true })
        .expect(201)
    ).body as { number: number; warningTotal: number; finalizedBy: string }
    expect(v1).toMatchObject({ number: 1, warningTotal: 2, finalizedBy: '영업' })

    // 확정 뒤에도 초안은 계속된다: 질문을 해당 없음으로, 장 하나 다시 쓰기
    await item('Q-1', { status: 'dropped' })
    await call('post', `/advisor/requests/${id}/proposal/apply`, finSales)
      .send({ sections: ['compute'] })
      .expect(202)
    await runner.settle()

    await call('get', `/advisor/requests/${id}/proposal?release=1`, delivery).expect(404)
    const r1 = (await call('get', `/advisor/requests/${id}/proposal?release=1`, finSales).expect(200))
      .body as View
    expect(r1.release?.number).toBe(1)
    expect(r1.canRewrite).toBe(false)
    expect(r1.sections.find((s) => s.key === 'compute')?.revision).toBe(2)
    expect(r1.items.find((i) => i.key === 'Q-1')).toMatchObject({ status: 'answered', content: 'RTO 4시간' })
    await call('get', `/advisor/requests/${id}/proposal?release=9`, finSales).expect(404)
    const now = await view(finSales, id)
    expect(now.release).toBeNull()
    expect(now.releases.map((r) => r.number)).toEqual([1])
    expect(now.sections.find((s) => s.key === 'compute')?.revision).toBe(3)

    const cmp = (await call('get', `/advisor/requests/${id}/proposal/compare?from=1`, finSales).expect(200))
      .body as {
      to: number | null
      sections: { key: string; from: number; to: number; changed: boolean }[]
      items: { key: string; from: string; to: string }[]
    }
    expect(cmp.to).toBeNull()
    expect(cmp.sections.filter((s) => s.changed).map((s) => [s.key, s.from, s.to])).toEqual([
      ['compute', 2, 3],
    ])
    expect(cmp.items).toEqual([{ key: 'Q-1', from: 'answered', to: 'dropped', contentChanged: true }])

    const md = await call(
      'get',
      `/advisor/requests/${id}/proposal/export?format=md&release=1`,
      finSales,
    ).expect(200)
    expect(md.headers['content-disposition']).toContain('-v1.md')
    expect(md.text).toContain('> 확정판 v1')
    expect(md.text).toContain('1차 제출본')
    expect(md.text).toContain('## 부록. 가정·확인 사항')
    expect(md.text).toContain('| Q-1 | 각본: DR 목표 RTO는? | 답함 | RTO 4시간 |')
    expect(md.text).toContain('(고객 확인 Q-1)')

    const actions = (
      await ownerDb().auditEntry.findMany({ where: { targetId: id }, select: { action: true } })
    ).map((a) => a.action)
    expect(actions).toEqual(
      expect.arrayContaining([
        'proposal.followup_applied',
        'proposal.finalized',
        'proposal.followup_suggested',
      ]),
    )
  })

  it('060 확정판 결정 → ADR 초안: 확정판이 있어야, 확인된 원칙 인용만 근거로, 출처가 결정에 보인다', async () => {
    const { id } = (await ask(finSales, { projectDocuments: [use(rfp)] }).expect(202)).body as { id: string }
    await view(finSales, id)
    const base = `/advisor/requests/${id}/proposal/decisions`
    // 결정 인용: 확인된 원칙(근거), 확인된 ADR(관련 기록), 확인 안 된 원칙(뺀다)
    const stored = await ownerDb().aiProposal.findUniqueOrThrow({ where: { requestId: id } })
    const outline = stored.outline as {
      summary: string
      decisions: { key: string; citations: { ref: string; verdict: string; title: string }[] }[]
    }
    const target = outline.decisions.find((d) => d.key === 'D-2')
    if (!target) throw new Error('D-2 없음')
    outline.summary = '각본 요약 ⟦RFP p.1⟧'
    target.citations = [
      { ref: prn, verdict: 'verified', title: '원칙' },
      { ref: 'ADR-0999@v1', verdict: 'verified', title: '다른 결정' },
      { ref: 'PRN-TA-9999@v1', verdict: 'removed', title: '없는 원칙' },
    ]
    await ownerDb().aiProposal.update({ where: { requestId: id }, data: { outline } })

    // 확정판이 없으면 옮기지 않는다. 영업은 ADR을 만들 수 없다
    await call('get', `${base}/D-2/adr-draft-preview`, finTA).expect(400)
    const canDraft = async (user: TestUser) =>
      (
        (await call('get', `/advisor/requests/${id}/proposal`, user).expect(200)).body as {
          canDraftAdr: boolean
        }
      ).canDraftAdr
    expect(await canDraft(finTA)).toBe(false)
    await call('post', `/advisor/requests/${id}/proposal/releases`, finSales)
      .send({ acknowledgedWarnings: true })
      .expect(201)
    await call('get', `${base}/D-2/adr-draft-preview`, finSales).expect(403)
    expect([await canDraft(finTA), await canDraft(finSales)]).toEqual([true, false])
    await call('get', `${base}/D-9/adr-draft-preview`, finTA).expect(404)
    await call('get', `${base}/X-1/adr-draft-preview`, finTA).expect(404)
    await call('get', `${base}/D-2/adr-draft-preview?release=5`, finTA).expect(404)

    const preview = (await call('get', `${base}/D-2/adr-draft-preview`, finTA).expect(200)).body as {
      title: string
      area: string
      divisionCodes: string[]
      projectCode: string | null
      context: string
      options: { name: string; pros: string[]; cons: string[] }[]
      decision: string
      grounds: string[]
      claimKeys: string[]
      release: number
      existing: unknown[]
    }
    expect(preview).toMatchObject({
      title: '각본 결정 2',
      area: 'TA',
      divisionCodes: ['FIN'],
      projectCode: 'FIN/EOS',
      decision: '각본: 결정 2',
      grounds: [prn],
      claimKeys: ['D-2'],
      release: 1,
      existing: [],
    })
    expect(preview.options.map((o) => o.name)).toEqual(['각본: 결정 2', '대안 A'])
    expect(preview.context).toContain('각본 요약 (RFP p.1)')
    expect(preview.context).toContain('관련 기록: ADR-0999@v1')
    expect(preview.context).toContain('확정판 v1의 D-2에서 시작')
    expect(preview.context).not.toContain('PRN-TA-9999')

    // 확인 안 된 근거를 끼워 넣어도 서버가 뺀다
    const body = Object.fromEntries(
      Object.entries(preview).filter(([k]) => k !== 'existing' && k !== 'release'),
    )
    const created = (
      await call('post', `${base}/D-2/adr-draft`, finTA)
        .send({ ...body, release: 1, grounds: [prn, 'PRN-TA-9999@v1'] })
        .expect(201)
    ).body as { code: string; versionNo: number }
    expect(created.versionNo).toBe(1)
    const adr = (await call('get', `/adrs/${created.code}/versions/1`, finTA).expect(200)).body as {
      grounds: { citation: string }[] | string[]
      context: string
    }
    expect(JSON.stringify(adr.grounds)).toContain(prn)
    expect(JSON.stringify(adr.grounds)).not.toContain('PRN-TA-9999')
    expect(adr.context).toContain('결정 후보(제안에서 약속, 사람이 정한다): 각본: 결정 2')

    const after = (await view(finTA, id)) as unknown as {
      outline: { decisions: { key: string; adrs: { code: string; versionNo: number }[] }[] }
    }
    expect(after.outline.decisions.map((d) => [d.key, d.adrs])).toEqual([
      ['D-1', []],
      ['D-2', [{ code: created.code, versionNo: 1 }]],
      ['D-3', []],
    ])
    expect(
      (
        (await call('get', `${base}/D-2/adr-draft-preview`, finTA).expect(200)).body as {
          existing: unknown[]
        }
      ).existing,
    ).toEqual([{ code: created.code, versionNo: 1 }])
    const provenance = (
      await call('get', `/advisor/drafts/${created.code}/v/1/provenance`, finTA).expect(200)
    ).body as { action: string; requestKind: string; claimKeys: string[] }[]
    expect(provenance).toEqual([
      expect.objectContaining({ action: 'adr_draft_created', requestKind: 'proposal', claimKeys: ['D-2'] }),
    ])
    const audit = await ownerDb().auditEntry.findFirstOrThrow({
      where: { targetId: id, action: 'advisor.applied' },
    })
    expect(audit.after).toMatchObject({ claimKeys: ['D-2'], release: 1 })
  })

  it('수행팀(PM 아님)은 볼 수 없고, 끝나지 않은 초안은 손댈 수 없다', async () => {
    const { id } = (await ask(finSales, { projectDocuments: [use(rfp)] }).expect(202)).body as { id: string }
    await call('put', `/advisor/requests/${id}/proposal/items/A-1`, finSales)
      .send({ status: 'confirmed' })
      .expect(409)
    await runner.settle()
    await call('put', `/advisor/requests/${id}/proposal/items/A-1`, delivery)
      .send({ status: 'confirmed' })
      .expect(404)
    await call('get', `/advisor/requests/${id}/proposal/releases`, airSales).expect(404)
    expect((await call('get', `/advisor/requests/${id}/proposal/releases`, finTA).expect(200)).body).toEqual(
      [],
    )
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
