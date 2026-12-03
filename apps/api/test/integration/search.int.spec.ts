import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { approve, draft, kernelOf, subjectOf } from '../support/artifacts.js'
import { divisionId, ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

type Hit = { code: string; title: string; status: string; href: string }

describe('전역 검색 (US5, R10)', () => {
  let t: TestApp
  const search = async (user: TestUser, q: string) =>
    (
      await t
        .http()
        .get(`/api/v1/search?q=${encodeURIComponent(q)}`)
        .set('Origin', TEST_ORIGIN)
        .set('Cookie', user.cookie)
        .expect(200)
    ).body as Hit[]

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  it('ID 접두·제목 부분 일치로 찾고 한글 2글자도 된다', async () => {
    const architect = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'COMMON' }] })
    const actor = await subjectOf(t, architect.id)
    const prn = await kernelOf(t).create(
      actor,
      draft({ type: 'BSL', architectArea: 'AA', divisionCode: 'COMMON', title: '클라우드 우선 원칙' }),
    )
    await kernelOf(t).create(
      actor,
      draft({ type: 'ADR', divisionCode: 'COMMON', title: '메시지 브로커 선정' }),
    )

    expect((await search(architect, 'bsl')).map((h) => h.code)).toEqual([prn.code])
    expect((await search(architect, 'BSL-AA-00')).map((h) => h.code)).toEqual([prn.code])
    expect(await search(architect, '클라')).toMatchObject([
      { code: prn.code, title: '클라우드 우선 원칙', href: `/baselines/${prn.code}` },
    ])
    expect((await search(architect, '브로커')).map((h) => h.code)).toEqual(['ADR-0001'])
    expect(await search(architect, '없는말')).toEqual([])
    expect(await search(architect, '100%_')).toEqual([])
  })

  it('권한 밖은 0건, 역할 미지정은 COMMON 승인본만, 승인본만 보는 사용자는 초안 제목으로 못 찾는다', async () => {
    const common = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'COMMON' }] })
    const fin = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'FIN' }] })
    const air = await createUser({ grants: [{ role: 'sales', division: 'AIR' }] })
    const nobody = await createUser()
    const commonActor = await subjectOf(t, common.id)
    const kernel = kernelOf(t)

    const prn = await kernel.create(
      commonActor,
      draft({ type: 'BSL', architectArea: 'AA', divisionCode: 'COMMON', title: '공개 원칙' }),
    )
    await approve(t, commonActor, commonActor, prn.code, 1)
    await kernel.revise(commonActor, prn.code)
    await kernel.editDraft(commonActor, prn.code, 2, 0, { title: '비밀 초안 제목' })
    await kernel.create(
      await subjectOf(t, fin.id),
      draft({ type: 'ADR', divisionCode: 'FIN', title: '금융 결정' }),
    )

    expect((await search(nobody, '공개')).map((h) => h.code)).toEqual([prn.code])
    expect(await search(nobody, '비밀')).toEqual([])
    expect(await search(nobody, '금융')).toEqual([])
    expect(await search(air, '금융')).toEqual([])
    expect(await search(air, '공개')).toMatchObject([
      { code: prn.code, title: '공개 원칙', status: 'approved' },
    ])
    expect(await search(common, '비밀')).toMatchObject([
      { code: prn.code, title: '비밀 초안 제목', status: 'draft' },
    ])
    expect((await search(fin, '금융')).map((h) => h.code)).toEqual(['ADR-0001'])
  })

  it('최대 20건이고 1만 건에서도 p95 1초 이내다(SC-007)', async () => {
    const admin = await createUser({ grants: [{ role: 'admin' }] })
    const author = await createUser()
    const common = await divisionId('COMMON')
    await ownerDb().$executeRaw`
      WITH a AS (
        INSERT INTO artifact (id, code, type, author_id, owner_id, latest_version_no, approved_version_no, search_title, approved_title, updated_at)
        SELECT gen_random_uuid(), 'ADR-' || lpad(g::text, 5, '0'), 'ADR', ${author.id}::uuid, ${author.id}::uuid, 1, 1,
               '시험 결정 ' || g, '시험 결정 ' || g, now()
        FROM generate_series(10000, 19999) g
        RETURNING id, approved_title
      ),
      d AS (
        INSERT INTO artifact_division (artifact_id, division_id) SELECT a.id, ${common}::uuid FROM a
      )
      INSERT INTO artifact_version (id, artifact_id, version_no, status, title, summary, body, body_schema, approved_at, approved_by, created_by, updated_at)
      SELECT gen_random_uuid(), a.id, 1, 'approved', a.approved_title, '', '{}'::jsonb, 'test@1', now(), ${author.id}::uuid, ${author.id}::uuid, now() FROM a`

    expect(await search(admin, '시험 결정')).toHaveLength(20)
    const timings: number[] = []
    for (const q of [
      '시험',
      '결정 1999',
      'ADR-1',
      '없는검색어',
      '결정',
      '시험 결정 15',
      'adr-15',
      '험 결',
      '정 18',
      'ADR-19999',
    ]) {
      for (const user of [admin, author]) {
        const started = performance.now()
        await search(user, q)
        timings.push(performance.now() - started)
      }
    }
    timings.sort((a, b) => a - b)
    const p95 = timings[Math.ceil(timings.length * 0.95) - 1] ?? Infinity
    expect(p95).toBeLessThan(1000)
  })
})
