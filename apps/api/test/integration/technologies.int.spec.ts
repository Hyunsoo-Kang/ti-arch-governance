import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

type Tech = {
  id: string
  name: string
  aliases: string[]
  active: boolean
  mergedInto: { id: string } | null
}
type Page = { items: Tech[]; total: number }

describe('공유 기술 목록 (003 FR-003a·FR-003b)', () => {
  let t: TestApp
  let category: string
  const req = (method: 'get' | 'post' | 'patch', path: string, user: TestUser) =>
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

  it('아키텍트가 등록하고, 이름·별칭이 겹치면 기존 기술과 함께 409를 돌려준다', async () => {
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })

    const created = (
      await req('post', '/technologies', architect)
        .send({ name: 'PostgreSQL', aliases: ['Postgres', 'postgres'], defaultCategoryId: category })
        .expect(201)
    ).body as Tech
    expect(created).toMatchObject({ name: 'PostgreSQL', aliases: ['Postgres'], active: true })

    await req('post', '/technologies', sales).send({ name: 'Kafka', defaultCategoryId: category }).expect(403)
    const dup = await req('post', '/technologies', architect)
      .send({ name: 'postgre-sql', defaultCategoryId: category })
      .expect(409)
    expect(dup.body).toMatchObject({ type: '/problems/technology-exists', existing: { id: created.id } })
    await req('post', '/technologies', architect)
      .send({ name: 'Postgres', defaultCategoryId: category })
      .expect(409)

    const found = (await req('get', '/technologies?q=postgres', sales).expect(200)).body as Page
    expect(found.items.map((i) => i.id)).toEqual([created.id])
    expect(
      await ownerDb().auditEntry.findMany({ where: { action: 'technology.created', targetId: created.id } }),
    ).toHaveLength(1)
  })

  it('051 분류로 좁힌다 — 대분류면 그 아래 소분류 전부, 소분류면 그것만', async () => {
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const db = ownerDb()
    const cloud = await db.taxonomyTerm.findUniqueOrThrow({
      where: { scheme_code: { scheme: 'tech_category', code: 'cloud' } },
    })
    const leaf = async (code: string) =>
      (await db.taxonomyTerm.findUniqueOrThrow({ where: { scheme_code: { scheme: 'tech_category', code } } }))
        .id
    const make = async (name: string, defaultCategoryId: string) =>
      (
        (await req('post', '/technologies', architect).send({ name, defaultCategoryId }).expect(201))
          .body as Tech
      ).id
    const bedrock = await make('Amazon Bedrock', await leaf('cloud-ai'))
    const gcs = await make('Google Cloud Storage', await leaf('cloud-storage'))
    await make('Kafka', await leaf('integration-broker'))

    const names = async (query: string) =>
      ((await req('get', `/technologies?${query}`, architect).expect(200)).body as Page).items.map(
        (i) => i.id,
      )
    expect(await names(`categoryId=${cloud.id}`)).toEqual([bedrock, gcs])
    expect(await names(`categoryId=${await leaf('cloud-ai')}`)).toEqual([bedrock])
    expect(await names(`categoryId=${cloud.id}&q=google`)).toEqual([gcs])
    await req('get', '/technologies?categoryId=nope', architect).expect(400)
  })

  it('관리자만 고치고 병합하며, 병합된 기술은 검색에서 빠지고 남는 기술로 해석된다', async () => {
    const admin = await createUser({ grants: [{ role: 'admin' }] })
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const make = async (name: string) =>
      (
        (
          await req('post', '/technologies', architect)
            .send({ name, defaultCategoryId: category })
            .expect(201)
        ).body as Tech
      ).id
    const pg = await make('PostgreSQL')
    const typo = await make('PostgresQL DB')

    await req('patch', `/technologies/${pg}`, architect)
      .send({ aliases: ['PG'] })
      .expect(403)
    await req('post', `/technologies/${typo}/merge`, architect).send({ intoId: pg }).expect(403)
    expect(
      (
        (
          await req('patch', `/technologies/${pg}`, admin)
            .send({ aliases: ['PG'] })
            .expect(200)
        ).body as Tech
      ).aliases,
    ).toEqual(['PG'])

    await req('post', `/technologies/${typo}/merge`, admin).send({ intoId: typo }).expect(409)
    await req('post', `/technologies/${typo}/merge`, admin).send({ intoId: pg }).expect(200)
    await req('post', `/technologies/${pg}/merge`, admin).send({ intoId: typo }).expect(409)

    const active = (await req('get', '/technologies?q=postgres', architect).expect(200)).body as Page
    expect(active.items.map((i) => i.id)).toEqual([pg])
    const all = (await req('get', '/technologies?q=postgres&includeInactive=true', admin).expect(200))
      .body as Page
    expect(all.items.find((i) => i.id === typo)).toMatchObject({ active: false, mergedInto: { id: pg } })
    expect(
      await ownerDb().auditEntry.findMany({ where: { action: 'technology.merged', targetId: typo } }),
    ).toMatchObject([{ after: { intoId: pg } }])
  })
})
