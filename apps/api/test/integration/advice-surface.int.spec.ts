import { LAYOUT_PROMPT_VERSION } from '../../src/modules/advisor/application/prompts.js'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { InlineRunner } from '../../src/modules/advisor/infrastructure/inline-runner.js'
import { ScriptedModel } from '../../src/modules/advisor/infrastructure/scripted-model.js'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { governanceData } from '../support/governance-data.js'
import { createUser, type TestUser } from '../support/session.js'

type Component = {
  id: string
  component: string
  children?: string[]
  child?: string
  title?: string
  claims?: string[]
  label?: string
  action?: { event: { name: string; context?: { claims?: string[] } } }
}
type Surface = {
  catalogId: string
  catalogVersion: string
  fallback: boolean
  fallbackReason: string | null
  create: { version: string; createSurface: { surfaceId: string; catalogId: string } }
  components: { updateComponents: { surfaceId: string; components: Component[] } }
  data: {
    updateDataModel: {
      path: string
      value: {
        summary: string
        stats: { total: number; verified: number; rate: number | null }
        claims: Record<string, { key: string; section: string; statement: string }>
        sections: Record<string, string[]>
      }
    }
  }
}
type Request = {
  id: string
  status: string
  advice: { citationTotal: number; citationVerified: number } | null
  surface: Surface | null
  actions: string[]
}

const PLACEMENT = new Set([
  'ClaimList',
  'TechVerdictTable',
  'DecisionList',
  'SimilarList',
  'RiskTable',
  'RemainingClaims',
])

describe('AI가 구성하는 권고 결과 화면 (009)', () => {
  let t: TestApp
  let scripted: ScriptedModel
  let runner: InlineRunner
  let admin: TestUser
  let finTA: TestUser
  let finTA2: TestUser
  let delivery: TestUser
  let sales: TestUser
  let auditor: TestUser
  let seq = 0

  const call = (method: 'get' | 'post' | 'put', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)

  /** 매번 다른 요구사항(10분 재사용을 피함) */
  const ask = async (user: TestUser, requirement: string) => {
    seq += 1
    const { id } = (
      await call('post', '/advisor/requests', user)
        .send({ kind: 'advice', requirement: `${requirement} (${seq})`, divisionCode: 'FIN' })
        .expect(202)
    ).body as { id: string }
    await runner.settle()
    return id
  }
  const read = async (user: TestUser, id: string) =>
    (await call('get', `/advisor/requests/${id}`, user).expect(200)).body as Request

  const components = (s: Surface) => s.components.updateComponents.components
  const byId = (s: Surface, id: string) => components(s).find((c) => c.id === id)
  /** root부터 내용이 있는 구획 순서 */
  const sections = (s: Surface) => {
    const root = byId(s, 'root')
    return (root?.children ?? []).map((id) => byId(s, id)).filter((c) => c?.component === 'Section')
  }
  const descendants = (s: Surface, id: string): Component[] => {
    const c = byId(s, id)
    if (!c) return []
    const kids = [...(c.children ?? []), ...(c.child ? [c.child] : [])]
    return [c, ...kids.flatMap((k) => descendants(s, k))]
  }
  /** 모든 주장이 놓임 컴포넌트에 정확히 한 번(SC-002·SC-003) */
  const expectEachClaimOnce = (s: Surface) => {
    const placed = components(s).flatMap((c) => (PLACEMENT.has(c.component) ? (c.claims ?? []) : []))
    expect([...placed].sort()).toEqual(Object.keys(s.data.updateDataModel.value.claims).sort())
  }
  const firstClaim = (s: Surface) => Object.keys(s.data.updateDataModel.value.claims)[0] ?? ''
  const buttons = (s: Surface) =>
    components(s).flatMap((c) => (c.component === 'Button' && c.action ? [c.action.event.name] : []))

  const REQ = '정산 배치를 CentOS 서버에서 돌리고 Oracle DB를 쓴다'

  beforeAll(async () => {
    t = await createTestApp({ AI_PROVIDER: 'scripted', OBJECT_STORAGE: 'local' })
    scripted = t.app.get(ScriptedModel)
    runner = t.app.get(InlineRunner)
    await resetDatabase()
    const leaf = (
      await ownerDb().taxonomyTerm.findFirstOrThrow({
        where: { scheme: 'tech_category', active: true, parentId: { not: null } },
        orderBy: { code: 'asc' },
      })
    ).id
    admin = await createUser({ name: '관리자', grants: [{ role: 'admin' }] })
    finTA = await createUser({ name: 'TA1', grants: [{ role: 'architect', division: 'FIN', area: 'TA' }] })
    finTA2 = await createUser({ name: 'TA2', grants: [{ role: 'architect', division: 'FIN', area: 'TA' }] })
    delivery = await createUser({ name: '수행', grants: [{ role: 'delivery', division: 'FIN' }] })
    sales = await createUser({ name: '영업', grants: [{ role: 'sales', division: 'FIN' }] })
    auditor = await createUser({ name: '감사', grants: [{ role: 'auditor' }] })
    const data = governanceData(t, { admin, ta: finTA, ta2: finTA2, delivery }, leaf)
    const centos = await data.technology('CentOS')
    const rocky = await data.technology('Rocky Linux')
    const prn = await data.principle()
    await data.baseline(prn, [
      [centos, 'prohibited'],
      [rocky, 'standard'],
    ])
    const systemId = (
      (await call('post', '/systems', admin).send({ name: '정산 시스템', divisionCode: 'FIN' }).expect(201))
        .body as { id: string }
    ).id
    await data.adr(systemId, '정산 배치 OS 결정')
    await data.review(systemId, prn, '체크리스트 응답')
  })
  afterAll(() => t.close())
  beforeEach(async () => {
    await ownerDb().aiSettings.upsert({
      where: { id: 1 },
      update: {
        dailyLimit: 100,
        enabled: true,
        layoutEnabled: true,
        fallbackProvider: null,
        fallbackModel: null,
      },
      create: { id: 1, dailyLimit: 100 },
    })
  })

  it('기술 중심 요구사항: AI 배치가 저장되고 첫 구획이 기술 판정표, 모든 주장이 정확히 한 번', async () => {
    const id = await ask(delivery, REQ)
    const request = await read(delivery, id)
    expect(request.status).toBe('completed')
    const surface = request.surface
    if (!surface) throw new Error('surface 없음')
    expect(surface).toMatchObject({
      catalogId: 'https://tig.local/a2ui/governance/v1',
      catalogVersion: '1.0.0',
      fallback: false,
      fallbackReason: null,
      create: { version: '1.0', createSurface: { surfaceId: `advice-${id}` } },
    })
    const first = sections(surface)[0]
    expect(descendants(surface, first?.id ?? '').some((c) => c.component === 'TechVerdictTable')).toBe(true)
    expect(components(surface).some((c) => c.component === 'AlternativesCompare')).toBe(true)
    expectEachClaimOnce(surface)
    // 원칙은 각본이 고르지 않아 "나머지 항목"으로 붙는다
    expect(components(surface).some((c) => c.component === 'RemainingClaims')).toBe(true)
    // 화면 데이터는 007 결과와 같다(확인률·주장)
    const value = surface.data.updateDataModel.value
    expect(value.stats).toMatchObject({
      total: request.advice?.citationTotal,
      verified: request.advice?.citationVerified,
    })
    expect(Object.values(value.claims).some((c) => c.statement.includes('CentOS'))).toBe(true)
    // 수행팀은 ADR 초안 제안이 가능하다
    expect(buttons(surface)).toContain('open_adr_draft')
    expect(request.actions).toEqual(['open_adr_draft', 'add_ground', 'regenerate', 'feedback'])

    const row = await ownerDb().aiAdviceSurface.findUniqueOrThrow({ where: { requestId: id } })
    expect(row).toMatchObject({
      fallback: false,
      promptVersion: LAYOUT_PROMPT_VERSION,
      provider: 'anthropic',
      dropped: {},
    })
    expect(row.componentCount).toBe((row.components as unknown[]).length)

    // 다시 열어도 같은 배치(다시 만들지 않음)
    const calls = scripted.calls.length
    const again = await read(delivery, id)
    expect(again.surface?.components).toEqual(surface.components)
    expect(scripted.calls.length).toBe(calls)

    // 감사: 화면 글 없이 수·사유만
    const audit = await ownerDb().auditEntry.findFirstOrThrow({
      where: { action: 'advisor.layout', targetId: id },
    })
    expect(audit.after).toMatchObject({
      catalogVersion: '1.0.0',
      componentCount: row.componentCount,
      dropped: {},
      fallback: false,
      fallbackReason: null,
    })
    const text = JSON.stringify(audit.after)
    expect(text).not.toContain('판정')
    expect(text).not.toContain('CentOS')
    expect(text).not.toContain('정산')
  })

  it('나쁜 배치: 사유별로 버리고 나머지 주장은 "나머지 항목"으로, 화면에 버린 것이 나오지 않는다', async () => {
    const id = await ask(finTA, `${REQ} #scenario:bad-layout`)
    const request = await read(finTA, id)
    expect(request.status).toBe('completed')
    const surface = request.surface
    if (!surface) throw new Error('surface 없음')
    expect(surface.fallback).toBe(false)
    const row = await ownerDb().aiAdviceSurface.findUniqueOrThrow({ where: { requestId: id } })
    expect(row.dropped).toEqual({
      unknown_component: 1,
      unknown_property: 1,
      bad_claim: 1,
      bad_label: 1,
      forbidden_action: 1,
      duplicate_claim: 1,
    })
    const shown = JSON.stringify(components(surface))
    for (const gone of ['PieChart', 'delete_everything', 'T-99', '3건', 'example.com'])
      expect(shown).not.toContain(gone)
    expect(components(surface).some((c) => c.component === 'RemainingClaims')).toBe(true)
    expectEachClaimOnce(surface)
    const audit = await ownerDb().auditEntry.findFirstOrThrow({
      where: { action: 'advisor.layout', targetId: id },
    })
    expect(audit.after).toMatchObject({ dropped: row.dropped, fallback: false })
  })

  it('배치 호출이 실패하면 권고는 완료, 화면은 기본 배치(provider_error)', async () => {
    const id = await ask(finTA, `${REQ} #scenario:layout-down`)
    const request = await read(finTA, id)
    expect(request.status).toBe('completed')
    expect(request.surface).toMatchObject({ fallback: true, fallbackReason: 'provider_error' })
    const surface = request.surface
    if (!surface) throw new Error('surface 없음')
    // 기본 배치(RFP 권고서): 결론 → 기술 판정 → 원칙 … (047 순서)
    expect(sections(surface).map((s) => s?.title)).toEqual(
      expect.arrayContaining(['결론', '적용할 원칙', '기술 판정']),
    )
    expect(sections(surface)[0]?.title).toBe('결론')
    expectEachClaimOnce(surface)
    expect(await ownerDb().aiAdviceSurface.findUniqueOrThrow({ where: { requestId: id } })).toMatchObject({
      fallback: true,
      fallbackReason: 'provider_error',
      components: [],
      componentCount: 0,
    })
  })

  it('AI 배치를 끄면 배치 호출 없이 기본 배치(disabled)', async () => {
    await ownerDb().aiSettings.update({ where: { id: 1 }, data: { layoutEnabled: false } })
    const before = scripted.calls.length
    const id = await ask(finTA, REQ)
    const request = await read(finTA, id)
    expect(request.status).toBe('completed')
    expect(request.surface).toMatchObject({ fallback: true, fallbackReason: 'disabled' })
    const made = scripted.calls.slice(before).map((c) => c.submitTool)
    expect(made).toEqual(['submit_advice'])
    const row = await ownerDb().aiAdviceSurface.findUniqueOrThrow({ where: { requestId: id } })
    expect(row).toMatchObject({ fallbackReason: 'disabled', provider: null, model: null })
  })

  it('영업 사용자: 결과 수준 데이터로 만든 화면, 할 수 없는 동작(ADR 초안) 버튼은 없다', async () => {
    const id = await ask(sales, REQ)
    const request = await read(sales, id)
    expect(request.status).toBe('completed')
    const surface = request.surface
    if (!surface) throw new Error('surface 없음')
    expect(surface.fallback).toBe(false)
    expect(buttons(surface)).not.toContain('open_adr_draft')
    expect(buttons(surface)).toContain('feedback')
    expectEachClaimOnce(surface)
    // 결과 화면 옆 동작 목록도 같은 기준: ADR 초안은 빠지고, 미리보기도 거부한다
    expect(request.actions).toEqual(['add_ground', 'regenerate', 'feedback'])
    await call(
      'get',
      `/advisor/requests/${id}/adr-draft-preview?claims=${firstClaim(surface)}`,
      sales,
    ).expect(403)
    // 감사자는 남의 요청을 보지만 동작 버튼은 없다
    const auditedRequest = await read(auditor, id)
    const audited = auditedRequest.surface
    expect(audited && buttons(audited)).toEqual([])
    expect(auditedRequest.actions).toEqual([])
    // 감사자는 007처럼 지운 인용까지 본다. 주장 목록은 같다
    expect(audited?.data.updateDataModel.value.sections).toEqual(surface.data.updateDataModel.value.sections)
  })

  it('009 전 권고(배치 행 없음)는 기본 배치(legacy), 초안 점검·미완료는 surface null', async () => {
    const id = await ask(finTA, REQ)
    await ownerDb().aiAdviceSurface.delete({ where: { requestId: id } })
    const request = await read(finTA, id)
    expect(request.surface).toMatchObject({ fallback: true, fallbackReason: 'legacy' })
    const surface = request.surface
    if (!surface) throw new Error('surface 없음')
    expectEachClaimOnce(surface)
    expect(buttons(surface)).toEqual([])

    const { id: pending } = (
      await call('post', '/advisor/requests', finTA)
        .send({ kind: 'advice', requirement: '범위 없는 요청 009' })
        .expect(202)
    ).body as { id: string }
    await runner.settle()
    const awaiting = await read(finTA, pending)
    expect(awaiting.status).toBe('awaiting_scope')
    expect(awaiting.surface).toBeNull()
  })

  it('지표 layout 묶음과 설정 layoutEnabled(검사·감사 전후 값)', async () => {
    const today = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10)
    const metrics = (await call('get', `/admin/ai/metrics?from=${today}&to=${today}`, admin).expect(200))
      .body as {
      layout: {
        surfaces: number
        aiLayoutRate: number | null
        fallbackByReason: Record<string, number>
        droppedByReason: Record<string, number>
      }
    }
    const rows = await ownerDb().aiAdviceSurface.findMany()
    expect(metrics.layout.surfaces).toBe(rows.length)
    expect(metrics.layout.aiLayoutRate).toBeCloseTo(rows.filter((r) => !r.fallback).length / rows.length)
    expect(metrics.layout.fallbackByReason).toMatchObject({ provider_error: 1, disabled: 1 })
    expect(metrics.layout.droppedByReason).toMatchObject({ forbidden_action: 1, unknown_component: 1 })

    const view = (await call('get', '/admin/ai/settings', admin).expect(200)).body as {
      etag: string
      layoutEnabled: boolean
    }
    expect(view.layoutEnabled).toBe(true)
    await call('put', '/admin/ai/settings', admin)
      .set('If-Match', view.etag)
      .send({ layoutEnabled: 'no' })
      .expect(400)
    const updated = (
      await call('put', '/admin/ai/settings', admin)
        .set('If-Match', view.etag)
        .send({ layoutEnabled: false })
        .expect(200)
    ).body as { layoutEnabled: boolean }
    expect(updated.layoutEnabled).toBe(false)
    const audit = await ownerDb().auditEntry.findFirstOrThrow({
      where: { action: 'advisor.settings_updated' },
      orderBy: { occurredAt: 'desc' },
    })
    expect(audit.before).toMatchObject({ layoutEnabled: true })
    expect(audit.after).toMatchObject({ layoutEnabled: false })
  })
})
