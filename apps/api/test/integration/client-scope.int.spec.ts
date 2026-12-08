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
})
