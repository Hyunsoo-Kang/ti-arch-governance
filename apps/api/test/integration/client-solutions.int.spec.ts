import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

type Verdict = { verdict: string; blockedBy: string[]; checking: string[] }
type Transition = {
  solutionCount: number
  jdk: (Verdict & { version: string })[]
  highestJdk: string | null
  boot3: Verdict
  container: Verdict
  reissue: string[]
  reissuePresumed: string[]
  unknownCount: number
}
type Solution = {
  id: string
  version: number
  active: boolean
  technology: { id: string; name: string }
  systems: { id: string; name: string; otherClient: boolean }[]
  unknownCount: number
  jdk21: string
}
type Listed = {
  canEdit: boolean
  solutions: Solution[]
  systems: { id: string; name: string; transition: Transition | null }[]
}

const allYes = {
  jdk8: 'yes',
  jdk11: 'yes',
  jdk17: 'yes',
  jdk21: 'yes',
  jdk25: 'yes',
  javax: 'yes',
  jakarta: 'yes',
  integrationChange: 'no',
  ipBound: 'no',
  macBound: 'no',
  hostBound: 'no',
  reissueOnServerChange: 'no',
  containerSupport: 'yes',
} as const
const allChecking = Object.fromEntries(Object.keys(allYes).map((k) => [k, 'checking']))

describe('고객사 솔루션 전환 제약 (064)', () => {
  let t: TestApp
  let category: string
  const req = (method: 'get' | 'post' | 'put', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)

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

  async function setup() {
    const admin = await createUser({ grants: [{ role: 'admin' }] })
    const delivery = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
    const airArchitect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })
    const client = async (name: string) =>
      (await req('post', '/clients', admin).send({ divisionCode: 'FIN', name }).expect(201)).body as {
        id: string
      }
    const sli = await client('삼성생명')
    const other = await client('다른생명')
    const system = async (name: string, clientId: string) =>
      (await req('post', '/systems', admin).send({ name, divisionCode: 'FIN', clientId }).expect(201))
        .body as {
        id: string
      }
    const tech = async (name: string) =>
      (
        (await req('post', '/technologies', admin).send({ name, defaultCategoryId: category }).expect(201))
          .body as { id: string }
      ).id
    return {
      admin,
      delivery,
      sales,
      airArchitect,
      sli,
      other,
      core: await system('계정계', sli.id),
      channel: await system('채널계', sli.id),
      foreign: await system('남의 시스템', other.id),
      report: await tech('리포팅 솔루션'),
      crypto: await tech('암호화 모듈'),
    }
  }

  it('부문 수행팀이 만들고 고치며, 시스템별 전환 가능 범위를 계산한다. 영업은 읽기만, 다른 부문은 404', async () => {
    const s = await setup()
    const path = `/clients/${s.sli.id}/solutions`
    const report = (
      await req('post', path, s.delivery)
        .send({
          technologyId: s.report,
          productVersion: ' 5.0 ',
          vendor: '가상 업체',
          priority: 'high',
          activex: false,
          ...allYes,
          jdk21: 'checking',
          jdk25: 'no',
          systemIds: [s.core.id],
        })
        .expect(201)
    ).body as Solution
    expect(report).toMatchObject({
      version: 0,
      unknownCount: 1,
      systems: [{ name: '계정계', otherClient: false }],
    })
    await req('post', path, s.delivery)
      .send({
        technologyId: s.crypto,
        activex: false,
        ...allYes,
        ipBound: 'yes',
        containerSupport: 'no',
        reissueOnServerChange: 'checking',
        systemIds: [s.core.id, s.channel.id],
      })
      .expect(201)

    const listed = (await req('get', path, s.sales).expect(200)).body as Listed
    expect(listed.canEdit).toBe(false)
    const core = listed.systems.find((x) => x.name === '계정계')?.transition
    expect(core).toMatchObject({
      solutionCount: 2,
      highestJdk: '17',
      boot3: { verdict: 'ok' },
      container: { verdict: 'blocked', blockedBy: ['암호화 모듈'] },
      reissuePresumed: ['암호화 모듈'],
      unknownCount: 2,
    })
    expect(core?.jdk.find((j) => j.version === '21')).toMatchObject({
      verdict: 'unknown',
      checking: ['리포팅 솔루션 5.0'],
    })
    expect(listed.systems.find((x) => x.name === '채널계')?.transition?.highestJdk).toBe('25')

    await req('get', path, s.airArchitect).expect(404)
    await req('post', path, s.sales)
      .send({ technologyId: s.report, activex: false, ...allYes, systemIds: [] })
      .expect(403)
    await req('post', path, s.delivery)
      .send({ technologyId: s.report, activex: false, ...allYes, systemIds: [s.foreign.id] })
      .expect(400)
    await req('post', path, s.delivery)
      .send({ technologyId: s.report, activex: false, ...allYes, systemIds: [], extra: 1 })
      .expect(400)

    const update = { technologyId: s.report, activex: false, ...allChecking, systemIds: [s.channel.id] }
    const updated = (
      await req('put', `${path}/${report.id}`, s.delivery)
        .send({ ...update, version: 0 })
        .expect(200)
    ).body as Solution
    expect(updated).toMatchObject({ version: 1, unknownCount: 13, systems: [{ name: '채널계' }] })
    await req('put', `${path}/${report.id}`, s.delivery)
      .send({ ...update, version: 0 })
      .expect(409)

    const audits = await ownerDb().auditEntry.findMany({
      where: { action: { startsWith: 'client_solution.' } },
      orderBy: { occurredAt: 'asc' },
    })
    expect(audits.map((a) => a.action)).toEqual([
      'client_solution.created',
      'client_solution.created',
      'client_solution.updated',
    ])
  })

  it('사용 중지하면 계산에서 빠지고 되살릴 수 있다. 행은 남는다', async () => {
    const s = await setup()
    const path = `/clients/${s.sli.id}/solutions`
    const row = (
      await req('post', path, s.delivery)
        .send({ technologyId: s.report, activex: false, ...allYes, systemIds: [s.core.id] })
        .expect(201)
    ).body as Solution
    await req('post', `${path}/${row.id}/retire`, s.delivery).send({ version: 1 }).expect(409)
    const retired = (
      await req('post', `${path}/${row.id}/retire`, s.delivery).send({ version: 0 }).expect(201)
    ).body as Solution
    expect(retired.active).toBe(false)
    const listed = (await req('get', path, s.delivery).expect(200)).body as Listed
    expect(listed.solutions).toEqual([])
    expect(listed.systems.every((x) => x.transition === null)).toBe(true)
    const withRetired = (await req('get', `${path}?includeRetired=true`, s.delivery).expect(200))
      .body as Listed
    expect(withRetired.solutions.map((x) => x.active)).toEqual([false])
    await req('put', `${path}/${row.id}`, s.delivery)
      .send({ technologyId: s.report, activex: false, ...allYes, systemIds: [], version: 1 })
      .expect(409)
    await req('post', `${path}/${row.id}/restore`, s.delivery).send({ version: 1 }).expect(201)
    expect(((await req('get', path, s.delivery).expect(200)).body as Listed).solutions).toHaveLength(1)
    expect(await ownerDb().clientSolution.count()).toBe(1)
  })

  it('서버 구성의 전환 가능 범위, 추천 시스템, 기술 병합 뒤 남는 기술, 시스템 병합 시 연결 이동', async () => {
    const s = await setup()
    const path = `/clients/${s.sli.id}/solutions`
    await req('put', `/systems/${s.core.id}/stack`, s.delivery)
      .send({
        version: 0,
        servers: [
          {
            role: 'was',
            environment: 'prod',
            name: 'AP',
            count: 1,
            components: [{ technologyId: s.report, version: '5.0' }],
          },
        ],
      })
      .expect(200)
    expect(
      (
        (await req('get', `${path}/suggest-systems?technologyId=${s.report}`, s.sales).expect(200)).body as {
          name: string
        }[]
      ).map((x) => x.name),
    ).toEqual(['계정계'])

    const row = (
      await req('post', path, s.delivery)
        .send({
          technologyId: s.report,
          activex: false,
          ...allYes,
          jakarta: 'no',
          systemIds: [s.core.id, s.channel.id],
        })
        .expect(201)
    ).body as Solution
    const stack = (await req('get', `/systems/${s.core.id}/stack`, s.sales).expect(200)).body as {
      system: { clientId: string }
      transition: Transition
    }
    expect(stack.system.clientId).toBe(s.sli.id)
    expect(stack.transition).toMatchObject({ boot3: { verdict: 'blocked', blockedBy: ['리포팅 솔루션'] } })

    const renamed = (
      await req('post', '/technologies', s.admin)
        .send({ name: '리포팅 솔루션 신판', defaultCategoryId: category })
        .expect(201)
    ).body as { id: string }
    await req('post', `/technologies/${s.report}/merge`, s.admin).send({ intoId: renamed.id }).expect(200)
    const afterTech = (await req('get', path, s.sales).expect(200)).body as Listed
    expect(afterTech.solutions[0]?.technology).toEqual({ id: renamed.id, name: '리포팅 솔루션 신판' })

    await req('post', `/systems/${s.channel.id}/merge`, s.admin).send({ intoId: s.core.id }).expect(200)
    const afterMerge = (await req('get', path, s.sales).expect(200)).body as Listed
    expect(afterMerge.solutions.find((x) => x.id === row.id)?.systems.map((x) => x.name)).toEqual(['계정계'])
  })
})
