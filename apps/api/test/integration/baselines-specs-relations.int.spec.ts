import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'
import { principleV2Rest } from '../support/principle-fields.js'

type Spec = { key: string | null; label: string; value: string; display: string }
type Item = {
  no: number
  technology: {
    id: string
    name: string
    relations: { kind: string; direction: string; technology: { name: string } }[]
  }
  category: { id: string; code: string; parent: { code: string } | null }
  specs: Spec[]
}
type Version = {
  items: Item[]
  problems: { type: string; itemNos: number[]; blocking: boolean; message: string }[]
  etag: string
}
type Term = { id: string; code: string; parentId: string | null; specTemplate: { key: string }[] }
type Technology = {
  id: string
  relations: { id: string; kind: string; direction: string; technology: { id: string } }[]
}

/** US7: 세부 분류·스펙·기술 관계 (FR-031~FR-037) */
describe('기준선 세부 분류·스펙·관계 (US7)', () => {
  let t: TestApp
  let compute: string
  let language: string
  let framework: string
  let cloudTop: string
  const call = (method: 'get' | 'post' | 'patch' | 'delete', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const version = async (user: TestUser, code: string) =>
    (await call('get', `/baselines/${code}/versions/1`, user).expect(200)).body as Version
  const tech = async (user: TestUser, name: string, defaultCategoryId: string) =>
    (
      (await call('post', '/technologies', user).send({ name, defaultCategoryId }).expect(201))
        .body as Technology
    ).id

  async function approvedPrinciple(author: TestUser, reviewer: TestUser) {
    const { code } = (
      await call('post', '/principles', author)
        .send({
          area: 'TA',
          name: `근거 ${Date.now()}`,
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

  async function create(author: TestUser) {
    const { code } = (
      await call('post', '/baselines', author)
        .send({ area: 'TA', name: '기준선', scope: { kind: 'divisions', codes: ['FIN'] } })
        .expect(201)
    ).body as { code: string }
    return code
  }

  const save = async (author: TestUser, code: string, body: Record<string, unknown>, status: number) => {
    const etag = (await version(author, code)).etag
    return call('patch', `/baselines/${code}/versions/1`, author)
      .set('If-Match', etag)
      .send({
        name: '기준선',
        scope: { kind: 'divisions', codes: ['FIN'] },
        overview: '',
        grounds: [],
        ...body,
      })
      .expect(status)
  }

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(async () => {
    await resetDatabase()
    const terms = await ownerDb().taxonomyTerm.findMany({ where: { scheme: 'tech_category' } })
    const id = (code: string) => terms.find((x) => x.code === code)?.id ?? ''
    compute = id('cloud-compute')
    language = id('backend-language')
    framework = id('backend-framework')
    cloudTop = id('cloud')
  })

  it('분류는 대분류 > 소분류이고, 관리자가 소분류 스펙 틀을 고치며 대분류에는 틀을 둘 수 없다', async () => {
    const admin = await createUser({ grants: [{ role: 'admin' }] })
    const terms = (await call('get', '/taxonomy/terms?scheme=tech_category', admin).expect(200))
      .body as Term[]
    const sub = terms.find((x) => x.id === compute)
    expect(sub).toMatchObject({ parentId: cloudTop })
    expect(sub?.specTemplate.map((f) => f.key)).toEqual(['family', 'vcpu', 'memory_gb', 'purchase'])
    expect(terms.find((x) => x.id === cloudTop)).toMatchObject({ parentId: null, specTemplate: [] })

    await call('patch', `/taxonomy/terms/${cloudTop}`, admin)
      .send({ specTemplate: [{ key: 'x', label: 'X', type: 'text' }] })
      .expect(400)
    // 분류는 테스트 사이에 초기화되지 않으므로 기본 소분류 대신 새 소분류로 확인한다
    const child = (
      await call('post', '/taxonomy/terms', admin)
        .send({ code: `cloud-gpu-${Date.now()}`, label: 'GPU', parentId: cloudTop })
        .expect(201)
    ).body as Term
    expect(child).toMatchObject({ parentId: cloudTop, specTemplate: [] })
    const updated = (
      await call('patch', `/taxonomy/terms/${child.id}`, admin)
        .send({ specTemplate: [{ key: 'vcpu', label: 'vCPU', type: 'number', bound: 'min' }] })
        .expect(200)
    ).body as Term
    expect(updated.specTemplate).toEqual([
      { key: 'vcpu', label: 'vCPU', type: 'number', unit: null, bound: 'min', options: [] },
    ])
    await call('post', '/taxonomy/terms', admin)
      .send({ code: `nested-${Date.now()}`, label: '3단계', parentId: child.id })
      .expect(400)
    // 기술 기본 카테고리는 소분류만
    await call('post', '/technologies', admin)
      .send({ name: `대분류기술${Date.now()}`, defaultCategoryId: cloudTop })
      .expect(400)
  })

  it('항목 스펙은 틀 이름·단위를 복사해 저장하고, 형식 위반·대분류 지정을 거부한다', async () => {
    const author = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const ec2 = await tech(author, `EC2-${Date.now()}`, compute)
    const code = await create(author)

    const bad = await save(
      author,
      code,
      {
        items: [
          {
            technologyId: ec2,
            categoryId: compute,
            level: 'standard',
            specs: [{ key: 'vcpu', value: '네 개' }],
          },
        ],
      },
      400,
    )
    expect((bad.body as { errors: { field: string }[] }).errors[0]?.field).toBe('items.0.specs.0')
    await save(
      author,
      code,
      {
        items: [{ technologyId: ec2, categoryId: cloudTop, level: 'standard' }],
      },
      400,
    )

    await save(
      author,
      code,
      {
        items: [
          {
            technologyId: ec2,
            categoryId: compute,
            level: 'standard',
            specs: [
              { key: 'vcpu', value: '4' },
              { key: 'memory_gb', value: '16' },
              { key: 'purchase', value: '' },
              { key: null, label: '리전', value: '서울' },
            ],
          },
        ],
      },
      200,
    )
    const [saved] = (await version(author, code)).items
    expect(saved?.category).toMatchObject({ code: 'cloud-compute', parent: { code: 'cloud' } })
    expect(saved?.specs.map((s) => s.display)).toEqual(['vCPU ≥ 4', '메모리 ≥ 16GB', '리전: 서울'])
  })

  it('관계를 추가·삭제하고 자기·중복·순환을 막으며, 병합하면 관계를 남는 기술로 옮긴다', async () => {
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const admin = await createUser({ grants: [{ role: 'admin' }] })
    const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
    const java = await tech(architect, `Java-${Date.now()}`, language)
    const boot = await tech(architect, `Boot-${Date.now()}`, framework)
    const spring = await tech(architect, `Spring-${Date.now()}`, framework)

    await call('post', `/technologies/${boot}/relations`, sales)
      .send({ toId: java, kind: 'runs_on' })
      .expect(403)
    const added = (
      await call('post', `/technologies/${boot}/relations`, architect)
        .send({ toId: java, kind: 'runs_on', versionNote: ' 3.x는  Java 17 이상 ' })
        .expect(201)
    ).body as Technology
    expect(added.relations).toMatchObject([
      { kind: 'runs_on', direction: 'out', technology: { id: java }, versionNote: '3.x는 Java 17 이상' },
    ])
    await call('post', `/technologies/${boot}/relations`, architect)
      .send({ toId: java, kind: 'runs_on' })
      .expect(409)
    await call('post', `/technologies/${boot}/relations`, architect)
      .send({ toId: boot, kind: 'runs_on' })
      .expect(409)
    await call('post', `/technologies/${java}/relations`, architect)
      .send({ toId: boot, kind: 'runs_on' })
      .expect(409)
    const javaView = (await call('get', `/technologies/${java}`, sales).expect(200)).body as Technology
    expect(javaView.relations).toMatchObject([{ direction: 'in', technology: { id: boot } }])

    await call('post', `/technologies/${spring}/relations`, architect)
      .send({ toId: java, kind: 'runs_on' })
      .expect(201)
    await call('post', `/technologies/${spring}/merge`, admin).send({ intoId: boot }).expect(200)
    const merged = (await call('get', `/technologies/${boot}`, sales).expect(200)).body as Technology
    expect(merged.relations).toHaveLength(1)

    const relationId = merged.relations[0]?.id
    await call('delete', `/technologies/${java}/relations/${relationId}`, architect).expect(204)
    expect(
      ((await call('get', `/technologies/${boot}`, sales).expect(200)).body as Technology).relations,
    ).toEqual([])
    const actions = (await ownerDb().auditEntry.findMany({ where: { targetType: 'technology' } })).map(
      (a) => a.action,
    )
    expect(actions).toEqual(
      expect.arrayContaining(['technology.relation_added', 'technology.relation_removed']),
    )
  })

  it('쓰는 기술의 동작 기반 항목이 모두 금지면 사전 검사가 경고하지만 검토 요청은 된다', async () => {
    const author = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const reviewer = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const java = await tech(author, `Java-${Date.now()}`, language)
    const boot = await tech(author, `Boot-${Date.now()}`, framework)
    await call('post', `/technologies/${boot}/relations`, author)
      .send({ toId: java, kind: 'runs_on' })
      .expect(201)
    const prn = await approvedPrinciple(reviewer, author)
    const code = await create(author)
    await save(
      author,
      code,
      {
        grounds: [prn],
        items: [
          { technologyId: boot, categoryId: framework, level: 'standard' },
          { technologyId: java, categoryId: language, level: 'prohibited', replacementNo: 1 },
        ],
      },
      200,
    )
    const v = await version(author, code)
    expect(v.problems).toMatchObject([{ type: 'relation-conflict', blocking: false, itemNos: [1, 2] }])
    expect(v.items[0]?.technology.relations).toMatchObject([{ kind: 'runs_on', direction: 'out' }])
    await call('post', `/baselines/${code}/versions/1/review-request`, author)
      .send({ reviewerIds: [reviewer.id] })
      .expect(201)
  })

  it('대분류로 거르면 그 아래 소분류 항목을 가진 기준선이 나온다', async () => {
    const author = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const ec2 = await tech(author, `EC2-${Date.now()}`, compute)
    const code = await create(author)
    await save(
      author,
      code,
      {
        items: [{ technologyId: ec2, categoryId: compute, level: 'standard' }],
      },
      200,
    )
    const page = (await call('get', `/baselines?termId=${cloudTop}`, author).expect(200)).body as {
      items: { code: string }[]
    }
    expect(page.items.map((i) => i.code)).toEqual([code])
    const other = (await call('get', `/baselines?termId=${language}`, author).expect(200)).body as {
      items: unknown[]
    }
    expect(other.items).toEqual([])
  })
})
