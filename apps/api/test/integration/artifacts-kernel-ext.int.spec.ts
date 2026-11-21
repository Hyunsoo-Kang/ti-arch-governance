import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { approve, draft, kernelOf, subjectOf } from '../support/artifacts.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

type Page = { items: { code: string }[] }

describe('커널 확장 (002 Foundational)', () => {
  let t: TestApp
  const get = (path: string, user: TestUser) =>
    t.http().get(`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const post = (path: string, user: TestUser) =>
    t.http().post(`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const codes = async (path: string, user: TestUser) =>
    ((await get(path, user).expect(200)).body as Page).items.map((i) => i.code).sort()

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  it('여러 부문 산출물은 부문 중 하나라도 권한이 있으면 보이고 부문을 바꾸면 노출도 바뀐다', async () => {
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const finSales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
    const airSales = await createUser({ grants: [{ role: 'sales', division: 'AIR' }] })
    const logSales = await createUser({ grants: [{ role: 'sales', division: 'LOG' }] })
    const actor = await subjectOf(t, architect.id)
    const kernel = kernelOf(t)
    const { code } = await kernel.create(actor, {
      ...draft({ type: 'ADR', divisionCode: 'FIN' }),
      divisionCodes: ['FIN', 'AIR'],
    })
    await approve(t, actor, actor, code, 1)

    expect(await codes('/artifacts', finSales)).toEqual([code])
    expect(await codes('/artifacts', airSales)).toEqual([code])
    expect(await codes('/artifacts', logSales)).toEqual([])
    await get(`/artifacts/${code}`, logSales).expect(404)
    expect((await get(`/artifacts/${code}`, airSales).expect(200)).body).toMatchObject({
      divisions: [{ code: 'FIN' }, { code: 'AIR' }],
    })

    await kernel.setDivisions(actor, code, ['FIN'])
    expect(await codes('/artifacts', airSales)).toEqual([])
    expect(await errorCode(kernel.setDivisions(actor, code, ['COMMON', 'FIN']))).toBe('validation')
    await expect(
      ownerDb().$transaction([
        ownerDb()
          .$executeRaw`DELETE FROM artifact_division WHERE artifact_id IN (SELECT id FROM artifact WHERE code = ${code})`,
      ]),
    ).rejects.toThrow()
    expect(
      await ownerDb().auditEntry.findMany({ where: { action: 'artifact.divisions_changed' } }),
    ).toMatchObject([
      { targetId: code, before: { divisionCodes: ['AIR', 'FIN'] }, after: { divisionCodes: ['FIN'] } },
    ])
  })

  it('본문 검색은 초안을 볼 수 있을 때만 초안 본문을, 아니면 승인본 본문을 찾는다', async () => {
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
    const actor = await subjectOf(t, architect.id)
    const kernel = kernelOf(t)
    const { code } = await kernel.create(
      actor,
      draft({ type: 'ADR', divisionCode: 'FIN', body: { decision: '관리형 카프카를 쓴다' } }),
    )
    expect(await codes('/artifacts?q=카프카', architect)).toEqual([code])
    expect(await codes('/artifacts?q=카프카', sales)).toEqual([])

    await approve(t, actor, actor, code, 1)
    expect(await codes('/artifacts?q=카프카', sales)).toEqual([code])
    await kernel.revise(actor, code)
    await kernel.editDraft(actor, code, 2, 0, { body: { decision: '관리형 펄사로 바꾼다' } })
    expect(await codes('/artifacts?q=펄사', architect)).toEqual([code])
    expect(await codes('/artifacts?q=펄사', sales)).toEqual([])
    expect(await codes('/artifacts?q=카프카', sales)).toEqual([code])
  })

  it('버전 댓글은 쓰고 답하고 해결하며, 고치거나 지울 수 없고 승인 뒤에는 닫힌다', async () => {
    const author = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const reviewer = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
    const actor = await subjectOf(t, author.id)
    const kernel = kernelOf(t)
    const { code } = await kernel.create(actor, draft({ type: 'ADR', divisionCode: 'FIN' }))
    const path = `/artifacts/${code}/versions/1/comments`

    const top = (await post(path, reviewer).send({ body: '근거를 보강해 주세요' }).expect(201)).body as {
      id: string
    }
    await post(path, author).send({ body: '보강했습니다', parentId: top.id }).expect(201)
    const reply = (await get(path, author).expect(200)).body as { replies: { id: string }[] }[]
    expect(reply).toMatchObject([{ body: '근거를 보강해 주세요', replies: [{ body: '보강했습니다' }] }])
    await post(path, author).send({ body: '답글의 답글', parentId: reply[0]?.replies[0]?.id }).expect(400)
    await post(path, sales).send({ body: '영업 의견' }).expect(404)
    await post(path, author).send({ body: '   ' }).expect(400)

    const resolution = `/api/v1/artifacts/${code}/comments/${top.id}/resolution`
    await t.http().put(resolution).set('Origin', TEST_ORIGIN).set('Cookie', author.cookie).expect(204)
    expect(((await get(path, author).expect(200)).body as { resolvedBy: unknown }[])[0]).toMatchObject({
      resolvedBy: { id: author.id },
    })
    await t.http().delete(resolution).set('Origin', TEST_ORIGIN).set('Cookie', author.cookie).expect(204)

    await expect(
      ownerDb().$executeRaw`UPDATE artifact_comment SET body = '변조' WHERE id = ${top.id}::uuid`,
    ).rejects.toThrow()
    await expect(
      ownerDb().$executeRaw`DELETE FROM artifact_comment WHERE id = ${top.id}::uuid`,
    ).rejects.toThrow()

    await approve(t, actor, await subjectOf(t, reviewer.id), code, 1)
    await post(path, reviewer).send({ body: '승인 뒤 의견' }).expect(409)
    await t.http().put(resolution).set('Origin', TEST_ORIGIN).set('Cookie', author.cookie).expect(409)
    expect(
      (await ownerDb().auditEntry.findMany({ where: { action: { startsWith: 'artifact.comment_' } } })).map(
        (a) => a.action,
      ),
    ).toEqual([
      'artifact.comment_added',
      'artifact.comment_added',
      'artifact.comment_resolved',
      'artifact.comment_reopened',
    ])
  })

  it('폐기하면 참조하는 산출물에 재검토 필요와 담당자 할 일이 생기고 대체 원칙을 안내한다', async () => {
    const architect = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'COMMON' }] })
    const owner = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const actor = await subjectOf(t, architect.id)
    const ownerActor = await subjectOf(t, owner.id)
    const kernel = kernelOf(t)
    const prn = await kernel.create(
      actor,
      draft({ type: 'PRN', architectArea: 'AA', divisionCode: 'COMMON' }),
    )
    await approve(t, actor, actor, prn.code, 1)
    const replacement = await kernel.create(
      actor,
      draft({ type: 'PRN', architectArea: 'AA', divisionCode: 'COMMON' }),
    )
    await approve(t, actor, actor, replacement.code, 1)
    const adr = await kernel.create(ownerActor, draft({ type: 'ADR', divisionCode: 'FIN' }))
    await kernel.addReference(ownerActor, { code: adr.code, versionNo: 1 }, `${prn.code}@v1`, 'grounds')
    await approve(t, ownerActor, ownerActor, adr.code, 1)

    await kernel.deprecate(actor, prn.code, '대체 원칙으로 통합', replacement.code)
    expect(
      await ownerDb().artifactVersion.findFirst({ where: { artifact: { code: adr.code }, versionNo: 1 } }),
    ).toMatchObject({ status: 'approved', needsReviewSince: expect.any(Date) as Date })
    expect(
      await ownerDb().workItem.findMany({ where: { assigneeId: owner.id, doneAt: null } }),
    ).toMatchObject([{ kind: 'needs_review', reason: expect.stringContaining(replacement.code) as string }])
  })
})

async function errorCode(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as { code?: string }).code ?? String(error)
  }
}
