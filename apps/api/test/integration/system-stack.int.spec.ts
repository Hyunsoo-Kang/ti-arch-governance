import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

type Stack = {
  version: number
  canEdit: boolean
  servers: {
    name: string
    role: string
    count: number
    components: {
      technology: { id: string; name: string }
      version: string
      intel: { vulnerabilities: { total: number } } | null
    }[]
  }[]
}

describe('시스템 서버 구성 (045)', () => {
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
    const airArchitect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })
    const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
    const system = (
      await req('post', '/systems', delivery).send({ name: '계정계', divisionCode: 'FIN' }).expect(201)
    ).body as { id: string }
    const tech = async (name: string) =>
      (
        (await req('post', '/technologies', admin).send({ name, defaultCategoryId: category }).expect(201))
          .body as { id: string }
      ).id
    return {
      admin,
      delivery,
      airArchitect,
      sales,
      system,
      jeus: await tech('JEUS'),
      webtob: await tech('WebToB'),
    }
  }

  it('그 부문 수행팀이 서버와 구성 요소 버전을 저장하고, 다른 부문·영업은 못 고치며, 감사에 남는다', async () => {
    const { delivery, airArchitect, sales, system, jeus, webtob } = await setup()
    const empty = (await req('get', `/systems/${system.id}/stack`, sales).expect(200)).body as Stack
    expect(empty).toMatchObject({ version: 0, canEdit: false, servers: [] })
    await req('get', `/systems/${system.id}/stack`, airArchitect).expect(404)

    const body = {
      version: 0,
      servers: [
        {
          role: 'web',
          environment: 'prod',
          name: ' WEB ',
          count: 2,
          cpuCores: 4,
          memoryGb: 16,
          components: [{ technologyId: webtob, version: '5.0.0.6' }],
        },
        {
          role: 'was',
          environment: 'prod',
          name: 'AP',
          count: 2,
          components: [{ technologyId: jeus, version: ' 8.5.4 ', note: '도메인 2개' }],
        },
      ],
    }
    await req('put', `/systems/${system.id}/stack`, sales).send(body).expect(403)
    const saved = (await req('put', `/systems/${system.id}/stack`, delivery).send(body).expect(200))
      .body as Stack
    expect(saved.version).toBe(1)
    expect(saved.canEdit).toBe(true)
    expect(saved.servers.map((s) => [s.name, s.role, s.count])).toEqual([
      ['WEB', 'web', 2],
      ['AP', 'was', 2],
    ])
    expect(saved.servers[1]?.components[0]).toMatchObject({ technology: { name: 'JEUS' }, version: '8.5.4' })

    // 읽은 뒤 다른 사람이 고쳤으면 409
    await req('put', `/systems/${system.id}/stack`, delivery).send(body).expect(409)
    const bad = await req('put', `/systems/${system.id}/stack`, delivery)
      .send({
        ...body,
        version: 1,
        servers: [{ ...body.servers[0], components: [{ technologyId: jeus, version: 'latest' }] }],
      })
      .expect(400)
    expect(JSON.stringify(bad.body)).toContain('servers[0].components[0].version')

    const audit = await ownerDb().auditEntry.findFirstOrThrow({ where: { action: 'system.stack_set' } })
    expect(JSON.stringify(audit.after)).toContain('JEUS 8.5.4')
  })

  it('알려진 취약점이 있으면 그 버전 구성 요소에 붙는다', async () => {
    const { delivery, system, jeus } = await setup()
    await ownerDb().technology.update({ where: { id: jeus }, data: { osvPackage: 'pkg:generic/tmax/jeus' } })
    await ownerDb().technologyVulnerability.create({
      data: { technologyId: jeus, version: '8.5.4', osvId: 'OSV-1', severity: 'HIGH', summary: '원격 실행' },
    })
    const saved = (
      await req('put', `/systems/${system.id}/stack`, delivery)
        .send({
          version: 0,
          servers: [
            {
              role: 'was',
              environment: 'prod',
              name: 'AP',
              count: 1,
              components: [{ technologyId: jeus, version: '8.5.4' }],
            },
          ],
        })
        .expect(200)
    ).body as Stack
    expect(saved.servers[0]?.components[0]?.intel?.vulnerabilities.total).toBe(1)
  })
})
