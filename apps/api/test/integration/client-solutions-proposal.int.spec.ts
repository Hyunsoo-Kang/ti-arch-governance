import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { InlineRunner } from '../../src/modules/advisor/infrastructure/inline-runner.js'
import { ScriptedModel } from '../../src/modules/advisor/infrastructure/scripted-model.js'
import { pdf } from '../fixtures/advisor/documents.js'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

const answers = {
  jdk8: 'yes',
  jdk11: 'yes',
  jdk17: 'yes',
  jdk21: 'no',
  jdk25: 'no',
  javax: 'yes',
  jakarta: 'yes',
  integrationChange: 'no',
  ipBound: 'yes',
  macBound: 'no',
  hostBound: 'no',
  reissueOnServerChange: 'yes',
  containerSupport: 'no',
} as const

describe('제안 초안의 솔루션 제약 (064)', () => {
  let t: TestApp
  let runner: InlineRunner
  let scripted: ScriptedModel
  let storageDir: string

  const call = (method: 'get' | 'post' | 'put', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), 'tig-solutions-'))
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
  })
  afterAll(async () => {
    await t.close()
    await rm(storageDir, { recursive: true, force: true })
  })

  it('프로젝트 시스템을 쓰는 솔루션과 전환 가능 범위를 세 단계 모두에 넣고, 범위를 넘는 서술을 solution_conflict로 짚는다', async () => {
    const admin = await createUser({ name: '관리자', grants: [{ role: 'admin' }] })
    const finTA = await createUser({
      name: 'TA',
      grants: [{ role: 'architect', division: 'FIN', area: 'TA' }],
    })
    const finSales = await createUser({ name: '영업', grants: [{ role: 'sales', division: 'FIN' }] })
    const category = (
      await ownerDb().taxonomyTerm.findFirstOrThrow({
        where: { scheme: 'tech_category', active: true, parentId: { not: null } },
        orderBy: { code: 'asc' },
      })
    ).id
    const sli = (
      (await call('post', '/clients', admin).send({ divisionCode: 'FIN', name: '삼성생명' }).expect(201))
        .body as { id: string }
    ).id
    const system = async (name: string) =>
      (
        (await call('post', '/systems', admin).send({ name, divisionCode: 'FIN', clientId: sli }).expect(201))
          .body as { id: string }
      ).id
    const core = await system('계정계')
    const elsewhere = await system('다른 프로젝트 시스템')
    const tech = async (name: string) =>
      (
        (await call('post', '/technologies', admin).send({ name, defaultCategoryId: category }).expect(201))
          .body as { id: string }
      ).id
    const solutions = `/clients/${sli}/solutions`
    await call('post', solutions, finTA)
      .send({ technologyId: await tech('암호화 모듈'), activex: false, ...answers, systemIds: [core] })
      .expect(201)
    await call('post', solutions, finTA)
      .send({
        technologyId: await tech('다른 곳 솔루션'),
        activex: false,
        ...answers,
        systemIds: [elsewhere],
      })
      .expect(201)
    const projectId = (
      (
        await call('post', '/projects', admin)
          .send({ divisionCode: 'FIN', code: 'EOS', name: '현대화', clientId: sli, systemIds: [core] })
          .expect(201)
      ).body as { id: string }
    ).id

    const bytes = Buffer.from(pdf(['RFP 1쪽: 컨테이너 기반 전환']))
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

    const texts = (tool: string) =>
      scripted.calls
        .filter((c) => c.submitTool === tool)
        .flatMap((c) => c.parts)
        .flatMap((p) => (p.type === 'text' ? [p.text] : []))
        .join('\n')
    for (const tool of ['submit_outline', 'submit_section', 'submit_proposal_findings']) {
      const text = texts(tool)
      expect(text).toContain('<solutions>')
      expect(text).toContain('- 계정계: JDK 가능 8·11·17 / 불가 21·25')
      expect(text).toContain('컨테이너 불가(암호화 모듈)')
      expect(text).toContain('서버 교체 시 재발급 필요: 암호화 모듈')
      expect(text).not.toContain('다른 곳 솔루션')
      expect(text).not.toContain('다른 프로젝트 시스템')
    }

    const view = (await call('get', `/advisor/requests/${id}/proposal`, finSales).expect(200)).body as {
      findings: { kind: string; sectionKey: string | null; message: string }[]
    }
    expect(view.findings).toEqual(
      expect.arrayContaining([expect.objectContaining({ kind: 'solution_conflict', sectionKey: 'compute' })]),
    )
    const completed = await ownerDb().auditEntry.findFirstOrThrow({
      where: { action: 'advisor.completed', targetId: id },
      select: { after: true },
    })
    expect(completed.after).toMatchObject({ proposal: { solutions: 1, solutionsDropped: 0 } })
  })
})
