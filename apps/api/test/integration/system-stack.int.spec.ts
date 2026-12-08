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
      violation: boolean
      flagged: boolean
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

  it('취약점이 있으면 경고(flagged)지만 기준선 위반(violation)은 아니다', async () => {
    const { delivery, system, jeus } = await setup()
    await ownerDb().technologyVulnerability.create({
      data: { technologyId: jeus, version: '8.5.4', osvId: 'OSV-2', severity: 'LOW', summary: '정보 노출' },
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
    // osvPackage가 없으면 동향 요약이 없어 경고도 없다
    expect(saved.servers[0]?.components[0]).toMatchObject({ violation: false, flagged: false })
    await ownerDb().technology.update({ where: { id: jeus }, data: { osvPackage: 'pkg:generic/tmax/jeus' } })
    const read = (await req('get', `/systems/${system.id}/stack`, delivery).expect(200)).body as Stack
    expect(read.servers[0]?.components[0]).toMatchObject({ violation: false, flagged: true })
  })

  it('049 기술별 사용 현황: 볼 수 있는 부문 시스템의 설치를 기술별로 모으고, 취약점이 있는 기술이 먼저 온다', async () => {
    const { delivery, airArchitect, system, jeus, webtob } = await setup()
    await ownerDb().technology.update({ where: { id: jeus }, data: { osvPackage: 'pkg:generic/tmax/jeus' } })
    await ownerDb().technologyVulnerability.create({
      data: { technologyId: jeus, version: '8.5.4', osvId: 'OSV-3', severity: 'HIGH', summary: '원격 실행' },
    })
    await req('put', `/systems/${system.id}/stack`, delivery)
      .send({
        version: 0,
        servers: [
          {
            role: 'web',
            environment: 'prod',
            name: 'WEB',
            count: 2,
            components: [{ technologyId: webtob, version: '5.0' }],
          },
          {
            role: 'was',
            environment: 'prod',
            name: 'AP',
            count: 2,
            components: [{ technologyId: jeus, version: '8.5.4' }],
          },
          {
            role: 'was',
            environment: 'dev',
            name: 'AP 개발',
            count: 1,
            components: [{ technologyId: jeus, version: '8.5.4' }],
          },
        ],
      })
      .expect(200)
    type Usage = {
      systems: number
      technologies: {
        technology: { name: string }
        systems: number
        flagged: boolean
        installs: {
          version: string
          servers: number
          environments: string[]
          vulnerabilities: number
          system: { name: string }
        }[]
      }[]
    }
    const usage = (await req('get', '/stack-usage', delivery).expect(200)).body as Usage
    expect(usage.systems).toBe(1)
    expect(usage.technologies.map((x) => [x.technology.name, x.flagged])).toEqual([
      ['JEUS', true],
      ['WebToB', false],
    ])
    const [install, ...more] = usage.technologies[0]?.installs ?? []
    expect(more).toEqual([])
    expect(install).toMatchObject({
      version: '8.5.4',
      servers: 3,
      environments: ['prod', 'dev'],
      vulnerabilities: 1,
    })
    expect(install?.system.name).toBe('계정계')
    // 다른 부문 아키텍트에게는 FIN 시스템이 보이지 않는다
    const air = (await req('get', '/stack-usage', airArchitect).expect(200)).body as Usage
    expect(air).toEqual({ systems: 0, technologies: [] })
    const other = (await req('get', '/stack-usage?division=AIR', delivery).expect(200)).body as Usage
    expect(other.technologies).toEqual([])
    await req('get', '/stack-usage?division=COMMON', delivery).expect(400)
  })

  it('시스템을 합치면 서버 구성이 대상으로 옮겨지고, 둘 다 있으면 합치기를 막는다', async () => {
    const { admin, delivery, system, jeus } = await setup()
    const other = (
      await req('post', '/systems', delivery).send({ name: '계정계2', divisionCode: 'FIN' }).expect(201)
    ).body as { id: string }
    const server = (name: string) => ({
      version: 0,
      servers: [
        {
          role: 'was',
          environment: 'prod',
          name,
          count: 1,
          components: [{ technologyId: jeus, version: '8.5.4' }],
        },
      ],
    })
    await req('put', `/systems/${system.id}/stack`, delivery).send(server('AP')).expect(200)

    await req('post', `/systems/${system.id}/merge`, admin).send({ intoId: other.id }).expect(200)
    const moved = (await req('get', `/systems/${other.id}/stack`, delivery).expect(200)).body as Stack
    expect(moved.version).toBe(1)
    expect(moved.servers.map((s) => s.name)).toEqual(['AP'])
    const audit = await ownerDb().auditEntry.findFirstOrThrow({ where: { action: 'system.merged' } })
    expect(JSON.stringify(audit.after)).toContain('movedServers')

    const third = (
      await req('post', '/systems', delivery).send({ name: '계정계3', divisionCode: 'FIN' }).expect(201)
    ).body as { id: string }
    await req('put', `/systems/${third.id}/stack`, delivery).send(server('AP3')).expect(200)
    await req('post', `/systems/${third.id}/merge`, admin).send({ intoId: other.id }).expect(409)
    const kept = (await req('get', `/systems/${third.id}/stack`, delivery).expect(200)).body as Stack
    expect(kept.servers.map((s) => s.name)).toEqual(['AP3'])
  })
})
