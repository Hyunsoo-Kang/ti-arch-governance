import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { principleV2Rest } from '../support/principle-fields.js'
import { createUser, type TestUser } from '../support/session.js'

type Scope =
  | { kind: 'common' }
  | { kind: 'divisions'; codes: string[] }
  | { kind: 'clients'; ids: string[]; codes?: string[] }

describe('고객사 범위 (053)', () => {
  let t: TestApp
  let finTa: TestUser
  let finTa2: TestUser
  let airTa: TestUser
  let comTa: TestUser
  let comTa2: TestUser
  let sli: string
  let hanwha: string

  const call = (method: 'get' | 'post' | 'patch', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const clientsOf = async (code: string) =>
    (
      await ownerDb().artifactClient.findMany({
        where: { artifact: { code } },
        select: { clientId: true },
      })
    ).map((r) => r.clientId)

  async function principle(author: TestUser, scope: Scope, reviewer?: TestUser) {
    const { code } = (
      await call('post', '/principles', author)
        .send({ area: 'TA', name: `원칙 ${Math.random()}`, scope, statement: '서술', ...principleV2Rest })
        .expect(201)
    ).body as { code: string }
    if (reviewer) {
      await call('post', `/principles/${code}/versions/1/review-request`, author)
        .send({ reviewerIds: [reviewer.id] })
        .expect(201)
      await call('post', `/principles/${code}/versions/1/decisions`, reviewer)
        .send({ decision: 'approve' })
        .expect(200)
    }
    return code
  }

  async function leafId() {
    return (
      await ownerDb().taxonomyTerm.findFirstOrThrow({
        where: { scheme: 'tech_category', active: true, parentId: { not: null } },
        orderBy: { code: 'asc' },
      })
    ).id
  }

  async function tech(name: string, leaf: string) {
    return (
      (await call('post', '/technologies', finTa).send({ name, defaultCategoryId: leaf }).expect(201))
        .body as {
        id: string
      }
    ).id
  }

  /** 승인 기준선(항목: 기술 → 수준) */
  async function baseline(scope: Scope, prn: string, items: [string, string][], leaf: string) {
    const { code } = (
      await call('post', '/baselines', finTa)
        .send({ area: 'TA', name: `기준선 ${Math.random()}`, scope })
        .expect(201)
    ).body as { code: string }
    const v = (await call('get', `/baselines/${code}/versions/1`, finTa).expect(200)).body as {
      etag: string
      scope: Scope
    }
    await call('patch', `/baselines/${code}/versions/1`, finTa)
      .set('If-Match', v.etag)
      .send({
        name: '기준선',
        scope: v.scope.kind === 'clients' ? { kind: 'clients', ids: v.scope.ids } : v.scope,
        overview: '',
        grounds: [`${prn}@v1`],
        base: null,
        items: items.map(([technologyId, level]) => ({
          technologyId,
          categoryId: leaf,
          level,
          replacementNo: null,
        })),
      })
      .expect(200)
    await call('post', `/baselines/${code}/versions/1/review-request`, finTa)
      .send({ reviewerIds: [finTa2.id] })
      .expect(201)
    await call('post', `/baselines/${code}/versions/1/decisions`, finTa2)
      .send({ decision: 'approve', acknowledgeUnresolved: true })
      .expect(200)
    return code
  }

  /** ADR 초안에 기술을 넣고 기준선 대비 어긋남 인용을 본다 */
  async function adrConformance(scope: Scope, technologyIds: string[]) {
    const { code } = (
      await call('post', '/adrs', finTa).send({ area: 'TA', title: '결정', scope }).expect(201)
    ).body as { code: string }
    const v = (await call('get', `/adrs/${code}/versions/1`, finTa).expect(200)).body as { etag: string }
    await call('patch', `/adrs/${code}/versions/1`, finTa)
      .set('If-Match', v.etag)
      .send({
        title: '결정',
        scope,
        context: '',
        drivers: [],
        options: [],
        decision: null,
        consequences: { positive: [], negative: [], risks: [] },
        technologyIds,
        systemIds: [],
        grounds: [],
        supersedes: [],
      })
      .expect(200)
    const after = (await call('get', `/adrs/${code}/versions/1`, finTa).expect(200)).body as {
      conformance: { citation: string }[]
    }
    return after.conformance.map((c) => c.citation).sort()
  }

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(async () => {
    await t.close()
  })
  beforeEach(async () => {
    await resetDatabase()
    finTa = await createUser({ grants: [{ role: 'architect', division: 'FIN', area: 'TA' }] })
    finTa2 = await createUser({ grants: [{ role: 'architect', division: 'FIN', area: 'TA' }] })
    airTa = await createUser({ grants: [{ role: 'architect', division: 'AIR', area: 'TA' }] })
    comTa = await createUser({ grants: [{ role: 'architect', division: 'COMMON', area: 'TA' }] })
    comTa2 = await createUser({ grants: [{ role: 'architect', division: 'COMMON', area: 'TA' }] })
    const make = async (name: string) =>
      (
        (await call('post', '/clients', finTa).send({ divisionCode: 'FIN', name }).expect(201)).body as {
          id: string
        }
      ).id
    sli = await make('삼성생명')
    hanwha = await make('한화생명')
  })

  it('고객사 범위는 고객사 부문을 채워 저장하고, 그 부문 사람에게 보이며 고객사 연결이 남는다', async () => {
    const code = await principle(finTa, { kind: 'clients', ids: [sli] })
    const v = (await call('get', `/principles/${code}/versions/1`, finTa).expect(200)).body as {
      scope: Scope
    }
    expect(v.scope).toEqual({ kind: 'clients', ids: [sli], codes: ['FIN'] })
    expect(await clientsOf(code)).toEqual([sli])
    await call('get', `/principles/${code}`, airTa).expect(404)

    // 목록: 고객사 범위로 보이고, 고객사로 거를 수 있다
    await principle(finTa, { kind: 'divisions', codes: ['FIN'] })
    type Page = { items: { code: string; scope: Scope }[] }
    const bySli = (await call('get', `/principles?clientId=${sli}`, finTa).expect(200)).body as Page
    expect(bySli.items.map((i) => i.code)).toEqual([code])
    expect(bySli.items[0]?.scope).toEqual({ kind: 'clients', ids: [sli], codes: ['FIN'] })
    const byHanwha = (await call('get', `/principles?clientId=${hanwha}`, finTa).expect(200)).body as Page
    expect(byHanwha.items).toEqual([])

    // 없는 고객사, 다른 부문 아키텍트의 고객사 범위는 거부
    await call('post', '/principles', finTa)
      .send({
        area: 'TA',
        name: '없는 고객사',
        scope: { kind: 'clients', ids: ['00000000-0000-4000-8000-000000000000'] },
        statement: '서술',
        ...principleV2Rest,
      })
      .expect(400)
    await call('post', '/principles', airTa)
      .send({ area: 'TA', name: '남의 고객사', scope: { kind: 'clients', ids: [sli] }, ...principleV2Rest })
      .expect(403)

    // ADR도 고객사 범위로 만들고 연결이 맞춰진다
    const adr = (
      await call('post', '/adrs', finTa)
        .send({ area: 'TA', title: '고객사 결정', scope: { kind: 'clients', ids: [sli, hanwha] } })
        .expect(201)
    ).body as { code: string }
    expect((await clientsOf(adr.code)).sort()).toEqual([sli, hanwha].sort())
  })

  it('고객사 기준선의 근거는 공통·그 부문·같은 고객사 원칙이고, 다른 고객사 원칙은 아니다', async () => {
    const common = await principle(comTa, { kind: 'common' }, comTa2)
    const fin = await principle(finTa, { kind: 'divisions', codes: ['FIN'] }, finTa2)
    const mine = await principle(finTa, { kind: 'clients', ids: [sli] }, finTa2)
    const other = await principle(finTa, { kind: 'clients', ids: [hanwha] }, finTa2)

    const { code } = (
      await call('post', '/baselines', finTa)
        .send({ area: 'TA', name: '삼성생명 기준선', scope: { kind: 'clients', ids: [sli] } })
        .expect(201)
    ).body as { code: string }
    expect(await clientsOf(code)).toEqual([sli])
    const candidates = (
      await call('get', `/baselines/${code}/versions/1/grounds-candidates`, finTa).expect(200)
    ).body as { citation: string }[]
    expect(candidates.map((c) => c.citation).sort()).toEqual([common, fin, mine].map((c) => `${c}@v1`).sort())
    expect(candidates.map((c) => c.citation)).not.toContain(`${other}@v1`)

    // 부문 기준선은 고객사 원칙을 근거로 받지 않는다
    const division = (
      await call('post', '/baselines', finTa)
        .send({ area: 'TA', name: '금융 기준선', scope: { kind: 'divisions', codes: ['FIN'] } })
        .expect(201)
    ).body as { code: string }
    const divCandidates = (
      await call('get', `/baselines/${division.code}/versions/1/grounds-candidates`, finTa).expect(200)
    ).body as { citation: string }[]
    expect(divCandidates.map((c) => c.citation).sort()).toEqual([common, fin].map((c) => `${c}@v1`).sort())
  })

  it('범위를 고객사에서 부문으로 바꾸면 고객사 연결이 빠진다', async () => {
    const code = await principle(finTa, { kind: 'clients', ids: [sli] })
    const v = (await call('get', `/principles/${code}/versions/1`, finTa).expect(200)).body as {
      etag: string
    }
    await call('patch', `/principles/${code}/versions/1`, finTa)
      .set('If-Match', v.etag)
      .send({ scope: { kind: 'divisions', codes: ['FIN'] } })
      .expect(200)
    expect(await clientsOf(code)).toEqual([])
  })

  it('판정은 맥락 고객사 기준선을 부문·공통보다 앞세우고, 다른 고객사 기준선은 적용하지 않는다', async () => {
    const leaf = await leafId()
    const oracle = await tech('Oracle', leaf)
    const pg = await tech('PostgreSQL', leaf)
    const finPrn = await principle(finTa, { kind: 'divisions', codes: ['FIN'] }, finTa2)
    const sliPrn = await principle(finTa, { kind: 'clients', ids: [sli] }, finTa2)
    const fin = await baseline({ kind: 'divisions', codes: ['FIN'] }, finPrn, [[oracle, 'prohibited']], leaf)
    const mine = await baseline(
      { kind: 'clients', ids: [sli] },
      sliPrn,
      [
        [oracle, 'allowed'],
        [pg, 'prohibited'],
      ],
      leaf,
    )

    // 삼성생명: Oracle은 고객사 허용이 부문 금지를 이기고, PostgreSQL은 고객사 금지
    expect(await adrConformance({ kind: 'clients', ids: [sli] }, [oracle, pg])).toEqual([`${mine}@v1 #2`])
    // 한화생명·부문 범위: 삼성생명 기준선은 적용하지 않는다
    expect(await adrConformance({ kind: 'clients', ids: [hanwha] }, [oracle, pg])).toEqual([`${fin}@v1 #1`])
    expect(await adrConformance({ kind: 'divisions', codes: ['FIN'] }, [oracle, pg])).toEqual([
      `${fin}@v1 #1`,
    ])

    // 기술 기준표: 고객사를 고르면 그 고객사 항목이 앞서고, 고르지 않으면 고객사 기준선은 빠진다
    type Radar = {
      categories: {
        cells: Record<string, { technology: { id: string }; source: { code: string; client: boolean } }[]>
      }[]
    }
    const levelOf = (radar: Radar, techId: string) =>
      radar.categories.flatMap((c) =>
        Object.entries(c.cells).flatMap(([level, entries]) =>
          entries.filter((e) => e.technology.id === techId).map((e) => `${level}:${e.source.code}`),
        ),
      )
    const bySli = (await call('get', `/baselines/radar?clientId=${sli}`, finTa).expect(200)).body as Radar
    expect(levelOf(bySli, oracle)).toEqual([`allowed:${mine}`])
    expect(levelOf(bySli, pg)).toEqual([`prohibited:${mine}`])
    const byHanwha = (await call('get', `/baselines/radar?clientId=${hanwha}`, finTa).expect(200))
      .body as Radar
    expect(levelOf(byHanwha, oracle)).toEqual([`prohibited:${fin}`])
    expect(levelOf(byHanwha, pg)).toEqual([])
    const byFin = (await call('get', '/baselines/radar?division=FIN', finTa).expect(200)).body as Radar
    expect(levelOf(byFin, oracle)).toEqual([`prohibited:${fin}`])

    // 부문 기준선을 고객사 기준선 초안으로 복사하면 항목이 따라오고 근거는 다시 고른다
    const copied = (
      await call('post', `/baselines/${fin}/copies`, finTa)
        .send({ scope: { kind: 'clients', ids: [hanwha] } })
        .expect(201)
    ).body as { code: string }
    const v = (await call('get', `/baselines/${copied.code}/versions/1`, finTa).expect(200)).body as {
      scope: Scope
      grounds: unknown[]
    }
    expect(v.scope).toMatchObject({ kind: 'clients', ids: [hanwha] })
    expect(v.grounds).toEqual([])
    expect(await clientsOf(copied.code)).toEqual([hanwha])
  })

  it('승인본으로 새 초안을 만들면 출처가 남고, 원본 새 판 승인 때 담당자에게 알리고 확인함으로 끈다', async () => {
    const source = await principle(finTa, { kind: 'divisions', codes: ['FIN'] }, finTa2)
    const copy = (
      await call('post', `/principles/${source}/copies`, finTa)
        .send({ scope: { kind: 'clients', ids: [sli] } })
        .expect(201)
    ).body as { code: string }
    expect(await clientsOf(copy.code)).toEqual([sli])
    type Source = {
      source: { code: string; copiedVersionNo: number; changed: boolean; canAck: boolean } | null
    }
    const sourceOf = async (user: TestUser) =>
      ((await call('get', `/artifacts/${copy.code}/source`, user).expect(200)).body as Source).source
    expect(await sourceOf(finTa)).toMatchObject({
      code: source,
      copiedVersionNo: 1,
      changed: false,
      canAck: true,
    })
    expect(
      ((await call('get', `/artifacts/${source}/source`, finTa).expect(200)).body as Source).source,
    ).toBeNull()

    // 원본 v2 승인 → 복사본 담당자에게 할 일, 변경 표시
    await call('post', `/principles/${source}/revisions`, finTa).expect(201)
    await call('post', `/principles/${source}/versions/2/review-request`, finTa)
      .send({ reviewerIds: [finTa2.id] })
      .expect(201)
    await call('post', `/principles/${source}/versions/2/decisions`, finTa2)
      .send({ decision: 'approve' })
      .expect(200)
    expect(await sourceOf(finTa)).toMatchObject({ changed: true })
    const open = () =>
      ownerDb().workItem.count({ where: { kind: 'source_changed', assigneeId: finTa.id, doneAt: null } })
    expect(await open()).toBe(1)

    // 담당자가 아니면 확인할 수 없고, 담당자가 확인하면 표시와 할 일이 사라진다
    expect(await sourceOf(finTa2)).toMatchObject({ canAck: false })
    await call('post', `/artifacts/${copy.code}/source-ack`, finTa2).expect(403)
    const acked = (await call('post', `/artifacts/${copy.code}/source-ack`, finTa).expect(200)).body as Source
    expect(acked.source).toMatchObject({ changed: false })
    expect(await open()).toBe(0)

    // 승인본이 없으면 복사할 수 없다
    const draftOnly = await principle(finTa, { kind: 'divisions', codes: ['FIN'] })
    await call('post', `/principles/${draftOnly}/copies`, finTa)
      .send({ scope: { kind: 'divisions', codes: ['FIN'] } })
      .expect(409)
  })
})
