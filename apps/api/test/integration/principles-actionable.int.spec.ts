import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

type Actionable = {
  statement: string
  problem: string
  benefits: string[]
  dos: string[]
  donts: string[]
  checks: string[]
  exceptions: { conditions: string; process: string }
  impacts: { organization: string; technology: string; cost: string }
}
type Version = {
  versionNo: number
  status: string
  bodySchema: string
  statement: string
  rationale: string
  implications: string
  actionable: Actionable | null
  etag: string
}

const scope = { kind: 'divisions', codes: ['FIN'] }

describe('실행형 원칙 (010)', () => {
  let t: TestApp
  let kim: TestUser
  let lee: TestUser
  const call = (method: 'get' | 'post' | 'patch', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const create = (body: Record<string, unknown>) =>
    call('post', '/principles', kim).send({ area: 'TA', scope, ...body })
  const version = async (code: string, versionNo = 1) =>
    (await call('get', `/principles/${code}/versions/${versionNo}`, kim).expect(200)).body as Version
  const save = (code: string, etag: string, body: Record<string, unknown>, versionNo = 1) =>
    call('patch', `/principles/${code}/versions/${versionNo}`, kim).set('If-Match', etag).send(body)
  const request = (code: string, versionNo = 1) =>
    call('post', `/principles/${code}/versions/${versionNo}/review-request`, kim).send({
      reviewerIds: [lee.id],
    })
  const approve = async (code: string, versionNo = 1) => {
    await request(code, versionNo).expect(201)
    await call('post', `/principles/${code}/versions/${versionNo}/decisions`, lee)
      .send({ decision: 'approve' })
      .expect(200)
  }
  const fieldsOf = (res: { body: unknown }) =>
    (res.body as { errors: { field: string }[] }).errors.map((e) => e.field)

  const full = {
    statement: '고객 데이터는 업무 시스템이 아닌 데이터 플랫폼의 단일 출처에서 읽는다.',
    problem: '시스템마다 고객 사본을 따로 들고 있어 주소 변경이 반영되지 않는다.',
    benefits: ['고객 정보 불일치 감소', '개인정보 파기 대상 추적이 쉬워진다'],
    dos: ['원천 시스템을 데이터 카탈로그에 등록한다'],
    donts: ['야간 배치로 고객 테이블을 통째로 복제하는 갈래복사'],
    checks: ['이 시스템이 원천이 아닌 고객 데이터를 저장하는가?'],
    exceptions: { conditions: '오프라인 운항 단말처럼 연결이 끊기는 환경', process: 'ADR로 승인' },
    impacts: { organization: '데이터 오너 지정', technology: 'CDC 연계 필요', cost: '' },
  }

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(async () => {
    await resetDatabase()
    kim = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    lee = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
  })

  it('새 원칙은 @2로 만들고 빈 필수 구역 이름으로 검토 요청을 막으며, 채우면 승인된다', async () => {
    const { code } = (await create({ name: '데이터 단일 출처', statement: full.statement }).expect(201))
      .body as { code: string }
    let v = await version(code)
    expect(v).toMatchObject({
      bodySchema: 'principle@2',
      statement: full.statement,
      rationale: '',
      implications: '',
      actionable: { statement: full.statement, problem: '', dos: [], donts: [] },
    })
    expect(
      (await ownerDb().artifactVersion.findFirstOrThrow({ where: { artifact: { code } } })).bodySchema,
    ).toBe('principle@2')

    expect(fieldsOf(await request(code).expect(400))).toEqual([
      'problem',
      'benefits',
      'dos',
      'checks',
      'impacts',
    ])

    await save(code, v.etag, {
      problem: full.problem,
      benefits: full.benefits,
      dos: ['  ', ...full.dos],
    }).expect(200)
    v = await version(code)
    expect(v.actionable?.dos).toEqual(full.dos)
    expect(fieldsOf(await request(code).expect(400))).toEqual(['checks', 'impacts'])

    await save(code, v.etag, {
      donts: full.donts,
      checks: full.checks,
      exceptions: full.exceptions,
      impacts: full.impacts,
    }).expect(200)
    await approve(code)

    const detail = (await call('get', `/principles/${code}`, kim).expect(200)).body as { current: Version }
    expect(detail.current).toMatchObject({
      status: 'approved',
      bodySchema: 'principle@2',
      statement: full.statement,
      actionable: full,
    })
  })

  it('@2 초안에 이전 형식 칸(근거·시사점)을 넣으면 그 칸 이름으로 거부한다', async () => {
    await create({ name: '거부', ...full, rationale: '근거' })
      .expect(400)
      .then((res) => expect(fieldsOf(res)).toEqual(['rationale']))
    const { code } = (await create({ name: '초안', ...full }).expect(201)).body as { code: string }
    const v = await version(code)
    expect(
      fieldsOf(await save(code, v.etag, { implications: '- 시사점', rationale: '근거' }).expect(400)),
    ).toEqual(['rationale', 'implications'])
    // 빈 이전 형식 칸은 해가 없으니 받아 준다
    await save(code, v.etag, { rationale: '' }).expect(200)
    expect(
      fieldsOf(await save(code, (await version(code)).etag, { statement: '가'.repeat(301) }).expect(400)),
    ).toEqual(['statement'])
  })

  it('@1 승인 원칙의 새 버전은 내용을 옮긴 @2 초안이고, @1 승인본은 그대로다', async () => {
    const { code } = (await create({ name: '관리형 플랫폼 우선' }).expect(201)).body as { code: string }
    // 010 이전에 만든 @1 초안을 흉내 낸다(초안은 본문을 바꿀 수 있다)
    const row = await ownerDb().artifactVersion.findFirstOrThrow({ where: { artifact: { code } } })
    await ownerDb().artifactVersion.update({
      where: { id: row.id },
      data: {
        bodySchema: 'principle@1',
        body: {
          statement: '새 시스템은 **관리형 플랫폼**을 먼저 쓴다.\n\n둘째 문단',
          rationale: '운영 부담을 줄인다.',
          implications: '',
          scope,
        },
      },
    })
    let v1 = await version(code)
    expect(v1).toMatchObject({
      bodySchema: 'principle@1',
      actionable: null,
      rationale: '운영 부담을 줄인다.',
    })
    // @1 초안은 @1 칸으로 계속 고치고, @2 칸은 받지 않는다
    expect(fieldsOf(await save(code, v1.etag, { dos: ['관리형'] }).expect(400))).toEqual(['dos'])
    await save(code, v1.etag, {
      implications: '- 기준선에서 표준 기술을 고른다\n2. 예외는 ADR로 남긴다',
    }).expect(200)
    v1 = await version(code)
    expect(v1.bodySchema).toBe('principle@1')
    await approve(code)

    const revised = await call('post', `/principles/${code}/revisions`, kim).expect(201)
    expect(revised.body).toMatchObject({ versionNo: 2 })
    const v2 = await version(code, 2)
    expect(v2).toMatchObject({
      bodySchema: 'principle@2',
      status: 'draft',
      statement: '새 시스템은 관리형 플랫폼을 먼저 쓴다.',
      rationale: '',
      actionable: {
        statement: '새 시스템은 관리형 플랫폼을 먼저 쓴다.',
        problem: '운영 부담을 줄인다.',
        dos: ['기준선에서 표준 기술을 고른다', '예외는 ADR로 남긴다'],
        benefits: [],
        checks: [],
      },
    })
    expect(await version(code, 1)).toMatchObject({ bodySchema: 'principle@1', status: 'approved' })
    // 옮겨 온 초안은 빈 필수 구역을 사람이 채워야 요청된다
    expect(fieldsOf(await request(code, 2).expect(400))).toEqual(['benefits', 'checks', 'impacts'])
    await save(
      code,
      v2.etag,
      { benefits: full.benefits, checks: full.checks, impacts: full.impacts },
      2,
    ).expect(200)
    await approve(code, 2)
    expect(await version(code, 1)).toMatchObject({ bodySchema: 'principle@1', status: 'superseded' })
  })

  it('@2 원칙의 새 버전은 그대로 복사한다', async () => {
    const { code } = (await create({ name: '복사', ...full }).expect(201)).body as { code: string }
    await approve(code)
    await call('post', `/principles/${code}/revisions`, kim).expect(201)
    expect(await version(code, 2)).toMatchObject({ bodySchema: 'principle@2', actionable: full })
  })

  it('목록 검색은 하지 않는다 항목의 낱말로도 찾고 카탈로그는 실행형 본문을 준다', async () => {
    const { code } = (await create({ name: '검색', ...full }).expect(201)).body as { code: string }
    await create({ name: '다른 원칙', statement: '다른 내용' }).expect(201)
    const search = async (q: string) =>
      (
        (await call('get', `/principles?q=${encodeURIComponent(q)}`, kim).expect(200)).body as {
          items: { code: string }[]
        }
      ).items.map((i) => i.code)
    expect(await search('갈래복사')).toEqual([code])
    expect(await search('오프라인 운항')).toEqual([code])
    await approve(code)
    expect(await search('갈래복사')).toEqual([code])

    const catalog = (await call('get', '/principles/catalog', kim).expect(200)).body as {
      area: string
      principles: (Version & { code: string })[]
    }[]
    const entry = catalog.find((a) => a.area === 'TA')?.principles.find((p) => p.code === code)
    expect(entry).toMatchObject({ bodySchema: 'principle@2', statement: full.statement, actionable: full })
  })
})
