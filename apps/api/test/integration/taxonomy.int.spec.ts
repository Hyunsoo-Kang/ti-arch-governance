import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { approve, draft, kernelOf, subjectOf } from '../support/artifacts.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

type Term = { id: string; code: string; label: string; active: boolean }
type Detail = { etag: string; terms: Term[]; tags: { name: string }[]; latestVersionNo: number }

describe('공통 분류체계 (US6)', () => {
  let t: TestApp
  let n = 0
  const req = (method: 'get' | 'post' | 'patch', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const uniqueCode = () => `cat-${Date.now().toString(36)}-${++n}`

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  it('기본 분류를 주고 관리자만 기술 카테고리를 추가·이름 변경·사용 중지한다', async () => {
    const admin = await createUser({ grants: [{ role: 'admin' }] })
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })

    const areas = (await req('get', '/taxonomy/terms?scheme=architect_area', architect).expect(200))
      .body as Term[]
    expect(areas.map((a) => a.code)).toEqual(['aa', 'ta', 'da'])

    const code = uniqueCode()
    await req('post', '/taxonomy/terms', architect).send({ code, label: '서비스 메시' }).expect(403)
    const created = await req('post', '/taxonomy/terms', admin)
      .send({ code, label: '서비스   메시' })
      .expect(201)
    const term = created.body as Term
    expect(term).toMatchObject({ code, label: '서비스 메시', active: true })
    await req('post', '/taxonomy/terms', admin).send({ code, label: '중복' }).expect(400)
    await req('post', '/taxonomy/terms', admin).send({ code: 'Bad Code', label: 'x' }).expect(400)

    await req('patch', `/taxonomy/terms/${term.id}`, architect).send({ label: '이름' }).expect(403)
    await req('patch', `/taxonomy/terms/${term.id}`, admin)
      .send({ label: '서비스 메시 · Istio', active: false })
      .expect(200)
    const active = (await req('get', '/taxonomy/terms?scheme=tech_category', admin).expect(200))
      .body as Term[]
    expect(active.some((t) => t.id === term.id)).toBe(false)
    const all = (
      await req('get', '/taxonomy/terms?scheme=tech_category&includeInactive=true', admin).expect(200)
    ).body as Term[]
    expect(all.find((t) => t.id === term.id)).toMatchObject({ label: '서비스 메시 · Istio', active: false })
    expect(await ownerDb().auditEntry.findMany({ where: { action: 'taxonomy.term_updated' } })).toMatchObject(
      [
        {
          before: { label: '서비스 메시', active: true },
          after: { label: '서비스 메시 · Istio', active: false },
        },
      ],
    )
  })

  it('쓰인 적 없는 기술 카테고리만 지우고 쓰인 값·아키텍처 영역은 409로 막는다', async () => {
    const admin = await createUser({ grants: [{ role: 'admin' }] })
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const del = (id: string | undefined, user: TestUser) =>
      t.http().delete(`/api/v1/taxonomy/terms/${id}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
    const typo = (
      await req('post', '/taxonomy/terms', admin)
        .send({ code: uniqueCode(), label: '오타 카테고리' })
        .expect(201)
    ).body as Term
    const used = (
      await req('post', '/taxonomy/terms', admin)
        .send({ code: uniqueCode(), label: '쓰는 카테고리' })
        .expect(201)
    ).body as Term
    const actor = await subjectOf(t, architect.id)
    const { code } = await kernelOf(t).create(actor, draft({ type: 'ADR', divisionCode: 'FIN' }))
    const detail = (await req('get', `/artifacts/${code}`, architect).expect(200)).body as Detail
    await req('patch', `/artifacts/${code}/metadata`, architect)
      .set('If-Match', detail.etag)
      .send({ termIds: [used.id] })
      .expect(200)

    await del(typo.id, architect).expect(403)
    await del(typo.id, admin).expect(204)
    expect((await del(used.id, admin).expect(409)).body).toMatchObject({ type: '/problems/term-in-use' })
    const area = (
      (await req('get', '/taxonomy/terms?scheme=architect_area', admin).expect(200)).body as Term[]
    )[0]
    await del(area?.id, admin).expect(409)
    await expect(
      ownerDb().$executeRaw`DELETE FROM taxonomy_term WHERE id = ${used.id}::uuid`,
    ).rejects.toThrow()
    expect(await ownerDb().taxonomyTerm.count({ where: { id: typo.id } })).toBe(0)
    expect(await ownerDb().auditEntry.findMany({ where: { action: 'taxonomy.term_deleted' } })).toMatchObject(
      [{ targetId: typo.id, before: { label: '오타 카테고리' } }],
    )
  })

  it('메타데이터 변경은 버전을 올리지 않고 전·후를 남기며, If-Match가 다르면 409, 사용 중지 분류는 새로 못 붙인다', async () => {
    const admin = await createUser({ grants: [{ role: 'admin' }] })
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const actor = await subjectOf(t, architect.id)
    const { code } = await kernelOf(t).create(actor, draft({ type: 'ADR', divisionCode: 'FIN' }))
    await approve(t, actor, actor, code, 1)
    const terms = (await req('get', '/taxonomy/terms?scheme=tech_category', architect).expect(200))
      .body as Term[]
    const cloud = terms.find((x) => x.code === 'cloud')
    const integration = terms.find((x) => x.code === 'integration')
    if (!cloud || !integration) throw new Error('기본 분류 없음')

    const before = (await req('get', `/artifacts/${code}`, architect).expect(200)).body as Detail
    await req('patch', `/artifacts/${code}/metadata`, architect)
      .send({ tags: ['x'] })
      .expect(400)
    const changed = await req('patch', `/artifacts/${code}/metadata`, architect)
      .set('If-Match', before.etag)
      .send({ termIds: [cloud.id, integration.id], tags: ['Kafka', '#kafka', 'MSA'] })
      .expect(200)
    const after = changed.body as Detail
    expect(after.terms.map((x) => x.code).sort()).toEqual(['cloud', 'integration'])
    expect(after.tags.map((x) => x.name)).toEqual(['kafka', 'msa'])
    expect(after.latestVersionNo).toBe(1)
    expect(after.etag).not.toBe(before.etag)
    await req('patch', `/artifacts/${code}/metadata`, architect)
      .set('If-Match', before.etag)
      .send({ tags: [] })
      .expect(409)

    const offCode = uniqueCode()
    const off = (
      await req('post', '/taxonomy/terms', admin).send({ code: offCode, label: '중지 예정' }).expect(201)
    ).body as Term
    await req('patch', `/taxonomy/terms/${off.id}`, admin).send({ active: false }).expect(200)
    await req('patch', `/artifacts/${code}/metadata`, architect)
      .set('If-Match', after.etag)
      .send({ termIds: [off.id] })
      .expect(400)

    expect(
      await ownerDb().auditEntry.findMany({ where: { action: 'artifact.metadata_changed' } }),
    ).toMatchObject([
      {
        targetId: code,
        before: { terms: [], tags: [] },
        after: { terms: ['cloud', 'integration'], tags: ['kafka', 'msa'] },
      },
    ])
    const delivery = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    await req('patch', `/artifacts/${code}/metadata`, delivery)
      .set('If-Match', after.etag)
      .send({ tags: ['x'] })
      .expect(403)
  })

  it('서로 다른 유형을 같은 분류·태그로 함께 조회하고 태그는 상위 10개를 제안한다', async () => {
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const actor = await subjectOf(t, architect.id)
    const kernel = kernelOf(t)
    const cloud = (
      (await req('get', '/taxonomy/terms?scheme=tech_category', architect).expect(200)).body as Term[]
    ).find((x) => x.code === 'cloud')
    if (!cloud) throw new Error('기본 분류 없음')
    const tag = async (code: string, termIds: string[], tags: string[]) => {
      const detail = (await req('get', `/artifacts/${code}`, architect).expect(200)).body as Detail
      await req('patch', `/artifacts/${code}/metadata`, architect)
        .set('If-Match', detail.etag)
        .send({ termIds, tags })
        .expect(200)
    }
    const adr = await kernel.create(actor, draft({ type: 'ADR', divisionCode: 'FIN' }))
    const bsl = await kernel.create(actor, draft({ type: 'BSL', architectArea: 'TA', divisionCode: 'FIN' }))
    const other = await kernel.create(actor, draft({ type: 'ADR', divisionCode: 'FIN' }))
    await tag(adr.code, [cloud.id], ['kubernetes'])
    await tag(bsl.code, [cloud.id], ['kubernetes', 'helm'])
    await tag(other.code, [], ['kafka'])

    const withUsage = (await req('get', '/taxonomy/terms?scheme=tech_category', architect).expect(200))
      .body as (Term & { usage: number })[]
    expect(withUsage.find((x) => x.id === cloud.id)?.usage).toBe(2)
    const codes = async (query: string) =>
      (
        (await req('get', `/artifacts${query}`, architect).expect(200)).body as { items: { code: string }[] }
      ).items
        .map((i) => i.code)
        .sort()
    expect(await codes(`?termId=${cloud.id}`)).toEqual([adr.code, bsl.code].sort())
    expect(await codes('?tag=Kubernetes&tag=helm')).toEqual([bsl.code])

    for (let i = 0; i < 12; i++)
      await ownerDb().tag.create({ data: { name: `kube-extra-${i}`, createdBy: architect.id } })
    const suggestions = (await req('get', '/tags/suggest?q=kube', architect).expect(200)).body as {
      name: string
    }[]
    expect(suggestions).toHaveLength(10)
    expect(suggestions[0]?.name).toBe('kube-extra-0')
    expect(
      ((await req('get', '/tags/suggest?q=kubernets', architect).expect(200)).body as { name: string }[]).map(
        (s) => s.name,
      ),
    ).toContain('kubernetes')
  })
})
