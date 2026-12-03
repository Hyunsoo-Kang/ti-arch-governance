import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { SunsetCheck } from '../../src/modules/baselines/application/sunset-check.js'
import { createTestApp, TEST_CRON_SECRET, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'
import { principleV2Rest } from '../support/principle-fields.js'

type Item = {
  no: number
  technology: { id: string; name: string }
  level: string
  versionLabel: string
  origin: string
  citation: string
  overrides: { level: string } | null
  commentCount: number
}
type Version = {
  code: string
  versionNo: number
  status: string
  name: string
  items: Item[]
  grounds: { citation: string; state: string }[]
  base: { citation: string } | null
  problems: { type: string; itemNos: number[]; blocking: boolean }[]
  needsReview: boolean
  needsReviewCauses: string[]
  etag: string
  editors: { id: string }[]
  permissions: Record<string, boolean>
}
type Candidate = { citation: string }

const principleFields = {
  statement: '관리형 서비스를 먼저 검토한다.',
  ...principleV2Rest,
}

describe('기준선 (003)', () => {
  let t: TestApp
  let category: string
  const call = (method: 'get' | 'post' | 'patch' | 'delete', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const version = async (user: TestUser, code: string, versionNo = 1) =>
    (await call('get', `/baselines/${code}/versions/${versionNo}`, user).expect(200)).body as Version
  const save = (user: TestUser, code: string, etag: string, body: Record<string, unknown>, versionNo = 1) =>
    call('patch', `/baselines/${code}/versions/${versionNo}`, user).set('If-Match', etag).send(body)
  const tech = async (user: TestUser, name: string) =>
    (
      (await call('post', '/technologies', user).send({ name, defaultCategoryId: category }).expect(201))
        .body as {
        id: string
      }
    ).id
  const item = (technologyId: string, extra: Record<string, unknown> = {}) => ({
    technologyId,
    categoryId: category,
    level: 'standard',
    ...extra,
  })

  /** 승인된 원칙 하나를 만든다(작성자 author, 검토자 reviewer). */
  async function approvedPrinciple(author: TestUser, reviewer: TestUser, scope: Record<string, unknown>) {
    const { code } = (
      await call('post', '/principles', author)
        .send({ area: 'TA', name: `근거 원칙 ${Date.now()}`, scope, ...principleFields })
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

  /** 초안을 만들고 내용을 저장한다. */
  async function draft(author: TestUser, scope: Record<string, unknown>, body: Record<string, unknown>) {
    const { code } = (
      await call('post', '/baselines', author).send({ area: 'TA', name: '기준선', scope }).expect(201)
    ).body as { code: string }
    const v = await version(author, code)
    const saved = (
      await save(author, code, v.etag, {
        name: '기준선',
        scope,
        overview: '',
        grounds: [],
        items: [],
        ...body,
      }).expect(200)
    ).body as Version
    return { code, version: saved }
  }

  async function approve(code: string, author: TestUser, reviewers: TestUser[], versionNo = 1) {
    await call('post', `/baselines/${code}/versions/${versionNo}/review-request`, author)
      .send({ reviewerIds: reviewers.map((r) => r.id) })
      .expect(201)
    for (const reviewer of reviewers)
      await call('post', `/baselines/${code}/versions/${versionNo}/decisions`, reviewer)
        .send({ decision: 'approve', acknowledgeUnresolved: true })
        .expect(200)
  }

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(async () => {
    await resetDatabase()
    category = (
      await ownerDb().taxonomyTerm.findFirstOrThrow({
        where: { scheme: 'tech_category', active: true, parentId: { not: null } },
        orderBy: { code: 'asc' },
      })
    ).id
  })

  describe('작성 (US1)', () => {
    it('영역·부문 권한 안에서만 만들고, 저장하면 새 항목에 번호를 매기며 지운 번호는 다시 쓰지 않는다', async () => {
      const finTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const finAa = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'FIN' }] })
      const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
      const commonDev = await createUser({ grants: [{ role: 'common_dev', division: 'FIN' }] })
      const scope = { kind: 'divisions', codes: ['FIN'] }

      await call('post', '/baselines', finAa).send({ area: 'TA', name: 'x', scope }).expect(403)
      await call('post', '/baselines', sales).send({ area: 'TA', name: 'x', scope }).expect(403)
      // 003 US1-8: 공통개발도 기준선을 만들 수 없다(001 표의 작성 권한을 좁힘)
      await call('post', '/baselines', commonDev).send({ area: 'TA', name: 'x', scope }).expect(403)
      await call('post', '/baselines', commonDev)
        .send({ area: 'TA', name: 'x', scope: { kind: 'common' } })
        .expect(403)
      await call('post', '/baselines', finTa)
        .send({ area: 'TA', name: 'x', scope: { kind: 'common' } })
        .expect(403)

      const pg = await tech(finTa, 'PostgreSQL')
      const oracle = await tech(finTa, 'Oracle Database')
      const kafka = await tech(finTa, 'Apache Kafka')
      const { code, version: v1 } = await draft(finTa, scope, {
        items: [item(pg, { minVersion: '14' }), item(oracle, { level: 'allowed' }), item(kafka)],
      })
      expect(code).toMatch(/^BSL-TA-\d{4}$/)
      expect(v1.items.map((i) => [i.no, i.technology.name, i.versionLabel, i.origin])).toEqual([
        [1, 'PostgreSQL', '14 이상', 'own'],
        [2, 'Oracle Database', '모든 버전', 'own'],
        [3, 'Apache Kafka', '모든 버전', 'own'],
      ])
      expect(v1.editors).toEqual([expect.objectContaining({ id: finTa.id })])
      expect(await ownerDb().baselineItem.count()).toBe(3)

      const kept = v1.items.filter((i) => i.no !== 2).map((i) => item(i.technology.id, { no: i.no }))
      const v2 = (
        await save(finTa, code, v1.etag, {
          name: '기준선',
          scope,
          overview: '',
          grounds: [],
          items: [...kept, item(oracle, { level: 'prohibited' })],
        }).expect(200)
      ).body as Version
      expect(v2.items.map((i) => i.no)).toEqual([1, 3, 4])
      await save(finTa, code, v1.etag, {
        name: '기준선',
        scope,
        overview: '',
        grounds: [],
        items: [],
      }).expect(409)
      await save(finTa, code, v2.etag, {
        name: '기준선',
        scope,
        overview: '',
        grounds: [],
        items: [item(pg, { no: 2 })],
      }).expect(400)
      await save(finTa, code, v2.etag, {
        name: '기준선',
        scope,
        overview: '',
        grounds: [],
        items: [item(pg, { sunsetOn: '2030-01-01' })],
      }).expect(400)
      await call('get', `/baselines/${code}/versions/1`, sales).expect(404)
    })

    it('근거 후보는 범위를 덮는 승인 원칙만, 기반 후보는 같은 영역 전사 공통 승인 기준선만이다', async () => {
      const commonTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'COMMON' }] })
      const commonTa2 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'COMMON' }] })
      const finTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const finTa2 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const airTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })
      const airTa2 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })
      const commonPrn = await approvedPrinciple(commonTa, commonTa2, { kind: 'common' })
      const finPrn = await approvedPrinciple(finTa, finTa2, { kind: 'divisions', codes: ['FIN'] })
      await approvedPrinciple(airTa, airTa2, { kind: 'divisions', codes: ['AIR'] })

      const pg = await tech(commonTa, 'PostgreSQL')
      const oracle = await tech(commonTa, 'Oracle Database')
      const base = await draft(
        commonTa,
        { kind: 'common' },
        { grounds: [commonPrn], items: [item(pg), item(oracle, { level: 'allowed' })] },
      )
      await approve(base.code, commonTa, [commonTa2])

      const scope = { kind: 'divisions', codes: ['FIN'] }
      const { code, version: v } = await draft(finTa, scope, {})
      const grounds = (
        await call('get', `/baselines/${code}/versions/1/grounds-candidates`, finTa).expect(200)
      ).body as Candidate[]
      expect(grounds.map((g) => g.citation).sort()).toEqual([commonPrn, finPrn].sort())
      const bases = (await call('get', `/baselines/${code}/versions/1/base-candidates`, finTa).expect(200))
        .body as Candidate[]
      expect(bases.map((b) => b.citation)).toEqual([`${base.code}@v1`])

      const saved = (
        await save(finTa, code, v.etag, {
          name: '금융 기준선',
          scope,
          overview: '',
          grounds: [finPrn],
          base: `${base.code}@v1`,
          items: [item(oracle, { level: 'prohibited' })],
        }).expect(200)
      ).body as Version
      expect(saved.base?.citation).toBe(`${base.code}@v1`)
      expect(saved.items.map((i) => [i.technology.name, i.origin, i.level])).toEqual([
        ['PostgreSQL', 'inherited', 'standard'],
        ['Oracle Database', 'overridden', 'prohibited'],
      ])
      expect(saved.items[0]?.citation).toBe(`${base.code}@v1 #1 PostgreSQL`)
      expect(saved.items[1]?.overrides?.level).toBe('allowed')

      const air = await draft(airTa, { kind: 'divisions', codes: ['AIR'] }, {})
      await save(airTa, air.code, air.version.etag, {
        name: '항공',
        scope: { kind: 'divisions', codes: ['AIR'] },
        overview: '',
        grounds: [finPrn],
        items: [],
      }).expect(400)
      await save(commonTa, base.code, (await version(commonTa, base.code)).etag, {
        name: 'x',
        scope: { kind: 'common' },
        overview: '',
        grounds: [],
        items: [],
      }).expect(409)
    })
  })

  describe('검토 (US2)', () => {
    it('사전 검사를 통과해야 요청되고, 지정 검토자 전원이 승인해야 승인되며 영업에게 보인다', async () => {
      const author = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const b = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const c = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
      const prn = await approvedPrinciple(b, c, { kind: 'divisions', codes: ['FIN'] })
      const java = await tech(author, 'Java')
      const centos = await tech(author, 'CentOS')
      const scope = { kind: 'divisions', codes: ['FIN'] }

      const empty = await draft(author, scope, {})
      const incomplete = await call('post', `/baselines/${empty.code}/versions/1/review-request`, author)
        .send({ reviewerIds: [b.id] })
        .expect(422)
      expect(incomplete.body).toMatchObject({ type: '/problems/incomplete' })

      const { code, version: v } = await draft(author, scope, {
        grounds: [prn],
        items: [
          item(java, { minVersion: '17' }),
          item(java, { minVersion: '21' }),
          item(centos, { level: 'sunset' }),
        ],
      })
      expect(v.problems.map((p) => [p.type, p.itemNos, p.blocking])).toEqual([
        ['item-overlap', [1, 2], true],
        ['sunset-date', [3], true],
        ['missing-replacement', [3], false],
      ])
      const overlap = await call('post', `/baselines/${code}/versions/1/review-request`, author)
        .send({ reviewerIds: [b.id] })
        .expect(422)
      expect(overlap.body).toMatchObject({ type: '/problems/item-overlap', itemNos: [1, 2] })

      const fixed = (
        await save(author, code, v.etag, {
          name: '자바 기준선',
          scope,
          overview: '',
          grounds: [prn],
          items: [
            item(java, { no: 1, minVersion: '17' }),
            item(java, { no: 2, maxVersion: '8', level: 'prohibited', replacementNo: 1 }),
            item(centos, { no: 3, level: 'sunset', sunsetOn: '2099-12-31' }),
          ],
        }).expect(200)
      ).body as Version
      expect(fixed.problems.map((p) => p.type)).toEqual(['missing-replacement'])

      await call('post', `/baselines/${code}/versions/1/review-request`, author)
        .send({ reviewerIds: [author.id] })
        .expect(400)
      await call('post', `/baselines/${code}/versions/1/review-request`, author)
        .send({ reviewerIds: [b.id, c.id] })
        .expect(201)
      await call('post', `/artifacts/${code}/versions/1/comments`, b)
        .send({ body: 'CentOS 대체 항목을 지정해 주세요', anchor: 'item:3' })
        .expect(201)
      expect(
        await ownerDb().notification.findMany({ where: { recipientId: author.id, kind: 'comment_added' } }),
      ).toHaveLength(1)
      expect((await version(author, code)).items.find((i) => i.no === 3)?.commentCount).toBe(1)

      await call('post', `/baselines/${code}/versions/1/decisions`, b)
        .send({ decision: 'approve', acknowledgeUnresolved: true })
        .expect(200)
      expect((await version(author, code)).status).toBe('in_review')
      await call('get', `/baselines/${code}/versions/1`, sales).expect(404)
      await call('post', `/baselines/${code}/versions/1/decisions`, c)
        .send({ decision: 'approve', acknowledgeUnresolved: true })
        .expect(200)
      expect((await version(sales, code)).status).toBe('approved')
      await call('patch', `/baselines/${code}/versions/1`, author).set('If-Match', '"0"').send({}).expect(400)
      expect(
        await ownerDb().auditEntry.findMany({
          where: {
            targetId: code,
            action: { in: ['baseline.created', 'baseline.draft_edited', 'baseline.review_requested'] },
          },
          select: { action: true },
          orderBy: { occurredAt: 'asc' },
        }),
      ).toEqual([{ action: 'baseline.created' }, { action: 'baseline.review_requested' }])
    })

    it('근거 원칙이 그 사이 폐기되면 승인이 막히고, 커널로 직접 전이할 수 없다', async () => {
      const author = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const b = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const c = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const prn = await approvedPrinciple(b, c, { kind: 'divisions', codes: ['FIN'] })
      const pg = await tech(author, 'PostgreSQL')
      const { code } = await draft(
        author,
        { kind: 'divisions', codes: ['FIN'] },
        { grounds: [prn], items: [item(pg)] },
      )
      await call('post', `/baselines/${code}/versions/1/review-request`, author)
        .send({ reviewerIds: [b.id] })
        .expect(201)
      await call('post', `/artifacts/${code}/versions/1/transition`, b)
        .send({ to: 'approved' })
        .expect((res) => {
          expect([403, 404]).toContain(res.status)
        })

      const prnCode = prn.split('@')[0] ?? ''
      await call('post', `/principles/${prnCode}/deprecation-request`, b)
        .send({ reason: '더 이상 쓰지 않는 원칙', reviewerIds: [c.id] })
        .expect(201)
      await call('post', `/principles/${prnCode}/versions/1/decisions`, c)
        .send({ decision: 'approve' })
        .expect(200)
      const blocked = await call('post', `/baselines/${code}/versions/1/decisions`, b)
        .send({ decision: 'approve' })
        .expect(409)
      expect(blocked.body).toMatchObject({ type: '/problems/invalid-reference' })
    })
  })

  describe('조회 (US3)', () => {
    it('목록은 권한 범위만 보이고 항목 기술·카테고리로 거르며, 원칙 쪽에서 참조가 보인다', async () => {
      const author = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const b = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const air = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })
      const air2 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })
      const finSales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
      const airSales = await createUser({ grants: [{ role: 'sales', division: 'AIR' }] })
      const prn = await approvedPrinciple(author, b, { kind: 'divisions', codes: ['FIN'] })
      const airPrn = await approvedPrinciple(air, air2, { kind: 'divisions', codes: ['AIR'] })
      const kafka = await tech(author, 'Apache Kafka')
      const pg = await tech(author, 'PostgreSQL')
      const other = (
        await ownerDb().taxonomyTerm.findFirstOrThrow({
          where: { scheme: 'tech_category', id: { not: category }, parentId: { not: null } },
        })
      ).id

      const fin = await draft(
        author,
        { kind: 'divisions', codes: ['FIN'] },
        { grounds: [prn], items: [item(kafka)] },
      )
      await approve(fin.code, author, [b])
      const airBsl = await draft(
        air,
        { kind: 'divisions', codes: ['AIR'] },
        {
          grounds: [airPrn],
          items: [{ technologyId: pg, categoryId: other, level: 'allowed' }],
        },
      )
      await approve(airBsl.code, air, [air2])
      const draftOnly = await draft(author, { kind: 'divisions', codes: ['FIN'] }, { items: [item(pg)] })

      const codes = async (user: TestUser, query = '') =>
        (
          (await call('get', `/baselines${query}`, user).expect(200)).body as {
            items: { code: string; itemCount: number }[]
          }
        ).items.map((i) => i.code)
      expect(await codes(finSales)).toEqual([fin.code])
      expect((await codes(author)).sort()).toEqual([fin.code, draftOnly.code].sort())
      expect(await codes(airSales)).toEqual([airBsl.code])
      expect(await codes(author, '?q=kafka')).toEqual([fin.code])
      expect(await codes(author, '?q=postgres')).toEqual([])
      expect(await codes(air, `?termId=${other}`)).toEqual([airBsl.code])
      await call('get', `/baselines/${fin.code}`, airSales).expect(404)

      const detail = (await call('get', `/baselines/${fin.code}`, finSales).expect(200)).body as {
        current: Version
        versions: { versionNo: number; approvedBy: { id: string }[] }[]
      }
      expect(detail.current.grounds).toMatchObject([{ citation: prn, state: 'current' }])
      expect(detail.versions).toMatchObject([{ versionNo: 1, approvedBy: [{ id: b.id }] }])

      const prnCode = prn.split('@')[0] ?? ''
      const principle = (await call('get', `/principles/${prnCode}`, finSales).expect(200)).body as {
        referencedBy: { citation: string; relation: string }[]
      }
      expect(principle.referencedBy).toMatchObject([{ citation: `${fin.code}@v1`, relation: 'grounds' }])
      const hits = (await call('get', `/search?q=${fin.code}`, finSales).expect(200)).body as {
        code: string
      }[]
      expect(hits.map((h) => h.code)).toContain(fin.code)
    })
  })

  describe('기술 기준표 (US4)', () => {
    it('부문별로 재정의·충돌을 계산하고, 볼 수 없는 기준선은 빠지며 반출은 권한·감사를 거친다', async () => {
      const commonTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'COMMON' }] })
      const commonTa2 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'COMMON' }] })
      const finTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const finTa2 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const airTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })
      const airTa2 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })
      const finSales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
      const commonPrn = await approvedPrinciple(commonTa, commonTa2, { kind: 'common' })
      const oracle = await tech(commonTa, 'Oracle Database')
      const pg = await tech(commonTa, 'PostgreSQL')

      const base = await draft(
        commonTa,
        { kind: 'common' },
        {
          grounds: [commonPrn],
          items: [item(oracle, { level: 'allowed' }), item(pg)],
        },
      )
      await approve(base.code, commonTa, [commonTa2])
      const fin = await draft(
        finTa,
        { kind: 'divisions', codes: ['FIN'] },
        {
          grounds: [commonPrn],
          base: `${base.code}@v1`,
          items: [item(oracle, { level: 'prohibited' })],
        },
      )
      await approve(fin.code, finTa, [finTa2])
      const air = await draft(
        airTa,
        { kind: 'divisions', codes: ['AIR'] },
        {
          grounds: [commonPrn],
          items: [item(oracle, { level: 'assess' })],
        },
      )
      await approve(air.code, airTa, [airTa2])

      type Entry = {
        technology: { name: string }
        level: string
        source: { code: string }
        conflict: boolean
        overrides: { level: string } | null
      }
      type Radar = { categories: { cells: Record<string, Entry[]> }[] }
      const entries = (radar: Radar) =>
        radar.categories
          .flatMap((c) => Object.values(c.cells).flat())
          .map((e) => [e.source.code, e.technology.name, e.level, e.conflict, e.overrides?.level ?? null])
          .sort()

      const finView = (await call('get', '/baselines/radar?division=FIN', finSales).expect(200)).body as Radar
      expect(entries(finView)).toEqual(
        [
          [base.code, 'PostgreSQL', 'standard', false, null],
          [fin.code, 'Oracle Database', 'prohibited', false, 'allowed'],
        ].sort(),
      )
      const airView = (await call('get', '/baselines/radar?division=AIR', airTa).expect(200)).body as Radar
      expect(entries(airView).filter((e) => e[1] === 'Oracle Database')).toEqual(
        [
          [base.code, 'Oracle Database', 'allowed', true, null],
          [air.code, 'Oracle Database', 'assess', true, null],
        ].sort(),
      )
      const salesAll = (await call('get', '/baselines/radar', finSales).expect(200)).body as Radar
      expect(entries(salesAll).some((e) => e[0] === air.code)).toBe(false)

      await call('post', '/baselines/exports', finSales).send({ kind: 'radar', division: 'FIN' }).expect(403)
      const exported = (
        await call('post', '/baselines/exports', finTa).send({ kind: 'radar', division: 'FIN' }).expect(201)
      ).body as { exportId: string }
      expect(
        await ownerDb().auditEntry.findMany({
          where: { action: 'baseline.exported', targetId: exported.exportId },
        }),
      ).toMatchObject([{ after: { kind: 'radar', scope: { division: 'FIN' } } }])
      await call('post', '/baselines/exports', finTa)
        .send({ kind: 'baseline', baselineCode: fin.code, versionNo: 1 })
        .expect(201)
      await call('post', '/baselines/exports', finSales)
        .send({ kind: 'baseline', baselineCode: fin.code, versionNo: 1 })
        .expect(403)
    })
  })

  describe('개정·전파·기한 경과 (US5)', () => {
    it('개정은 번호·근거·기반을 이어받고, 근거 원칙·기반 기준선이 개정되면 재검토 필요와 원인이 생기며 재검토 완료로 푼다', async () => {
      const commonTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'COMMON' }] })
      const commonTa2 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'COMMON' }] })
      const finTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const finTa2 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const prn = await approvedPrinciple(commonTa, commonTa2, { kind: 'common' })
      const pg = await tech(commonTa, 'PostgreSQL')
      const kafka = await tech(commonTa, 'Apache Kafka')
      const base = await draft(commonTa, { kind: 'common' }, { grounds: [prn], items: [item(pg)] })
      await approve(base.code, commonTa, [commonTa2])
      const fin = await draft(
        finTa,
        { kind: 'divisions', codes: ['FIN'] },
        {
          grounds: [prn],
          base: `${base.code}@v1`,
          items: [item(kafka), item(pg, { level: 'allowed' })],
        },
      )
      await approve(fin.code, finTa, [finTa2])

      const revised = (await call('post', `/baselines/${fin.code}/revisions`, finTa).expect(201))
        .body as Version
      expect(revised.versionNo).toBe(2)
      expect(
        revised.items
          .filter((i) => i.origin !== 'inherited')
          .map((i) => i.no)
          .sort(),
      ).toEqual([1, 2])
      expect(revised.grounds.map((g) => g.citation)).toEqual([prn])
      expect(revised.base?.citation).toBe(`${base.code}@v1`)
      expect((await call('post', `/baselines/${fin.code}/revisions`, finTa).expect(200)).body).toMatchObject({
        versionNo: 2,
      })
      expect(
        await ownerDb().baselineItem.count({
          where: { version: { artifact: { code: fin.code }, versionNo: 2 } },
        }),
      ).toBe(2)

      const prnCode = prn.split('@')[0] ?? ''
      await call('post', `/principles/${prnCode}/revisions`, commonTa).expect(201)
      await call('post', `/principles/${prnCode}/versions/2/review-request`, commonTa)
        .send({ reviewerIds: [commonTa2.id] })
        .expect(201)
      await call('post', `/principles/${prnCode}/versions/2/decisions`, commonTa2)
        .send({ decision: 'approve' })
        .expect(200)

      const flagged = await version(finTa, fin.code)
      expect(flagged.needsReview).toBe(true)
      expect(flagged.needsReviewCauses).toEqual([`근거 원칙 ${prnCode}이 v2로 개정됨`])
      expect(
        await ownerDb().workItem.findMany({
          where: { assigneeId: finTa.id, kind: 'needs_review', doneAt: null },
        }),
      ).toHaveLength(1)

      await call('delete', `/baselines/${fin.code}/versions/1/needs-review`, finTa)
        .send({ reason: '짧음' })
        .expect(400)
      await call('delete', `/baselines/${fin.code}/versions/1/needs-review`, finTa)
        .send({ reason: '원칙 개정 내용이 기준선에 영향 없음' })
        .expect(204)
      expect((await version(finTa, fin.code)).needsReview).toBe(false)
      expect(
        await ownerDb().auditEntry.findMany({
          where: { action: 'artifact.review_cleared', targetId: fin.code },
        }),
      ).toHaveLength(1)

      await call('post', `/baselines/${base.code}/revisions`, commonTa).expect(201)
      const v2 = await version(commonTa, base.code, 2)
      await save(
        commonTa,
        base.code,
        v2.etag,
        {
          name: '기준선',
          scope: { kind: 'common' },
          overview: '',
          grounds: [prn.replace('@v1', '@v2')],
          items: [item(pg, { no: 1, minVersion: '15' })],
        },
        2,
      ).expect(200)
      await approve(base.code, commonTa, [commonTa2], 2)
      expect((await version(finTa, fin.code)).needsReviewCauses).toEqual([
        `기반 기준선 ${base.code}이 v2로 개정됨`,
      ])
    })

    it('폐기 요청이 전원 승인되면 폐기되고 대체 기준선이 남는다', async () => {
      const finTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const finTa2 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const finTa3 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const prn = await approvedPrinciple(finTa2, finTa3, { kind: 'divisions', codes: ['FIN'] })
      const pg = await tech(finTa, 'PostgreSQL')
      const scope = { kind: 'divisions', codes: ['FIN'] }
      const old = await draft(finTa, scope, { grounds: [prn], items: [item(pg)] })
      await approve(old.code, finTa, [finTa2])
      const next = await draft(finTa, scope, { grounds: [prn], items: [item(pg, { minVersion: '15' })] })
      await approve(next.code, finTa, [finTa2])

      await call('post', `/baselines/${old.code}/deprecation-request`, finTa)
        .send({ reason: '새 기준선으로 통합합니다', replacementCode: next.code, reviewerIds: [finTa2.id] })
        .expect(201)
      await call('post', `/baselines/${old.code}/versions/1/decisions`, finTa2)
        .send({ decision: 'approve' })
        .expect(200)
      const detail = (await call('get', `/baselines/${old.code}`, finTa).expect(200)).body as {
        lifecycle: string
        replacedBy: string
      }
      expect(detail).toMatchObject({ lifecycle: 'deprecated', replacedBy: next.code })
      const list = (await call('get', '/baselines', finTa).expect(200)).body as { items: { code: string }[] }
      expect(list.items.map((i) => i.code)).not.toContain(old.code)
    })

    it('퇴출 기한이 지나면 cron이 재검토 필요·할 일을 한 번만 만들고, 비밀값이 없으면 거부한다', async () => {
      const finTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const finTa2 = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const prn = await approvedPrinciple(finTa2, finTa, { kind: 'divisions', codes: ['FIN'] })
      const centos = await tech(finTa, 'CentOS')
      const rocky = await tech(finTa, 'Rocky Linux')
      const { code } = await draft(
        finTa,
        { kind: 'divisions', codes: ['FIN'] },
        {
          grounds: [prn],
          items: [item(rocky), item(centos, { level: 'sunset', sunsetOn: '2030-06-30', replacementNo: 1 })],
        },
      )
      await approve(code, finTa, [finTa2])

      await t.http().get('/api/v1/internal/cron/baseline-sunsets').expect(401)
      await t
        .http()
        .get('/api/v1/internal/cron/baseline-sunsets')
        .set('Authorization', 'Bearer wrong-secret-0000000')
        .expect(401)
      expect(
        (
          await t
            .http()
            .get('/api/v1/internal/cron/baseline-sunsets')
            .set('Authorization', `Bearer ${TEST_CRON_SECRET}`)
            .expect(200)
        ).body,
      ).toEqual({ flagged: 0 })

      const sunset = t.app.get(SunsetCheck)
      expect(await sunset.run(new Date('2030-07-01T00:00:00Z'))).toEqual({ flagged: 1 })
      expect(await sunset.run(new Date('2030-07-02T00:00:00Z'))).toEqual({ flagged: 0 })
      const v = await version(finTa, code)
      expect(v.needsReview).toBe(true)
      expect(v.needsReviewCauses).toEqual(['항목 #2 CentOS 퇴출 기한(2030-06-30) 지남'])
      expect(
        await ownerDb().workItem.findMany({
          where: { assigneeId: finTa.id, kind: 'baseline_sunset_passed', doneAt: null },
        }),
      ).toHaveLength(1)
    })
  })

  describe('할 일·알림 (US6)', () => {
    it('검토 요청·반려·재요청·승인마다 기준선 할 일과 알림이 생기고 처리하면 사라진다', async () => {
      const author = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const b = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const c = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const prn = await approvedPrinciple(b, c, { kind: 'divisions', codes: ['FIN'] })
      const pg = await tech(author, 'PostgreSQL')
      const { code } = await draft(
        author,
        { kind: 'divisions', codes: ['FIN'] },
        { grounds: [prn], items: [item(pg)] },
      )
      const open = (userId: string, kind: string) =>
        ownerDb().workItem.count({ where: { assigneeId: userId, kind, doneAt: null } })

      await call('post', `/baselines/${code}/versions/1/review-request`, author)
        .send({ reviewerIds: [b.id, c.id] })
        .expect(201)
      expect([await open(b.id, 'baseline_review'), await open(c.id, 'baseline_review')]).toEqual([1, 1])

      await call('post', `/baselines/${code}/versions/1/decisions`, b)
        .send({ decision: 'reject', comment: '항목 설명을 보강해 주세요' })
        .expect(200)
      expect([await open(b.id, 'baseline_review'), await open(c.id, 'baseline_review')]).toEqual([0, 0])
      expect(await open(author.id, 'baseline_rejected')).toBe(1)

      await call('post', `/baselines/${code}/versions/1/review-request`, author)
        .send({ reviewerIds: [c.id] })
        .expect(201)
      expect(await open(author.id, 'baseline_rejected')).toBe(0)
      await call('post', `/baselines/${code}/versions/1/decisions`, c)
        .send({ decision: 'approve' })
        .expect(200)
      expect(await open(c.id, 'baseline_review')).toBe(0)
      expect(
        await ownerDb().notification.count({ where: { recipientId: author.id, kind: 'baseline_approved' } }),
      ).toBe(1)
    })
  })
})
