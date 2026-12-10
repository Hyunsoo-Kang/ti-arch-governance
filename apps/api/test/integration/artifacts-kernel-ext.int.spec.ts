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
    // 영업은 CMP를 일반 API로 못 읽으므로(006 C15) 승인본 열람이 같은 수행팀으로 본다
    const finSales = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const airSales = await createUser({ grants: [{ role: 'delivery', division: 'AIR' }] })
    const logSales = await createUser({ grants: [{ role: 'delivery', division: 'LOG' }] })
    const actor = await subjectOf(t, architect.id)
    const kernel = kernelOf(t)
    const { code } = await kernel.create(actor, {
      ...draft({ type: 'CMP', divisionCode: 'FIN' }),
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
    // 초안은 못 보고 승인본만 보는 사용자(영업은 CMP를 못 읽으므로 수행팀, 006 C15)
    const sales = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const actor = await subjectOf(t, architect.id)
    const kernel = kernelOf(t)
    const { code } = await kernel.create(
      actor,
      draft({ type: 'CMP', divisionCode: 'FIN', body: { decision: '관리형 카프카를 쓴다' } }),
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
    const { code } = await kernel.create(actor, draft({ type: 'REV', divisionCode: 'FIN' }))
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

  it('063 본인 댓글은 답글이 없을 때만 지우고, 지운 댓글은 숨겨지며 행은 남는다', async () => {
    const author = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const reviewer = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const actor = await subjectOf(t, author.id)
    const kernel = kernelOf(t)
    const { code } = await kernel.create(actor, draft({ type: 'REV', divisionCode: 'FIN' }))
    const path = `/artifacts/${code}/versions/1/comments`
    const del = (id: string, user: { cookie: string }) =>
      t
        .http()
        .delete(`/api/v1/artifacts/${code}/comments/${id}`)
        .set('Origin', TEST_ORIGIN)
        .set('Cookie', user.cookie)
    type Listed = { id: string; canDelete: boolean; replies: { id: string; canDelete: boolean }[] }

    const top = (await post(path, reviewer).send({ body: '근거를 보강해 주세요' }).expect(201)).body as {
      id: string
    }
    const answer = (await post(path, author).send({ body: '보강했습니다', parentId: top.id }).expect(201))
      .body as { id: string }
    const solo = (await post(path, author).send({ body: '혼자 남긴 의견' }).expect(201)).body as {
      id: string
    }

    const byReviewer = (await get(path, reviewer).expect(200)).body as Listed[]
    expect(byReviewer.map((c) => c.canDelete)).toEqual([false, false])
    expect(byReviewer[0]?.replies[0]?.canDelete).toBe(false)
    const byAuthor = (await get(path, author).expect(200)).body as Listed[]
    expect(byAuthor.map((c) => c.canDelete)).toEqual([false, true])
    expect(byAuthor[0]?.replies[0]?.canDelete).toBe(true)

    await del(top.id, author).expect(403)
    await del(top.id, reviewer).expect(409)
    await del(answer.id, reviewer).expect(403)
    await del(answer.id, author).expect(204)
    await del(answer.id, author).expect(404)
    await del(top.id, reviewer).expect(204)
    await post(path, author).send({ body: '지운 댓글에 답글', parentId: top.id }).expect(404)

    expect(((await get(path, author).expect(200)).body as Listed[]).map((c) => c.id)).toEqual([solo.id])
    expect(
      await ownerDb().artifactComment.count({
        where: { id: { in: [top.id, answer.id] }, deletedAt: { not: null } },
      }),
    ).toBe(2)
    await expect(
      ownerDb().$executeRaw`UPDATE artifact_comment SET deleted_at = NULL WHERE id = ${top.id}::uuid`,
    ).rejects.toThrow()
    const audits = await ownerDb().auditEntry.findMany({ where: { action: 'artifact.comment_deleted' } })
    expect(audits).toHaveLength(2)

    await approve(t, actor, await subjectOf(t, reviewer.id), code, 1)
    expect(((await get(path, author).expect(200)).body as Listed[])[0]?.canDelete).toBe(false)
    await del(solo.id, author).expect(409)
  })

  it('068 관리자는 버전 상태·작성자와 상관없이 답글 없고 해결되지 않은 댓글을 지운다', async () => {
    const author = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const reviewer = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const admin = await createUser({ grants: [{ role: 'admin' }] })
    const actor = await subjectOf(t, author.id)
    const { code } = await kernelOf(t).create(actor, draft({ type: 'REV', divisionCode: 'FIN' }))
    const path = `/artifacts/${code}/versions/1/comments`
    const call = (method: 'delete' | 'put', p: string, user: { cookie: string }) =>
      t.http()[method](`/api/v1/artifacts/${code}${p}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
    type Listed = { id: string; canDelete: boolean; replies: { id: string; canDelete: boolean }[] }
    const add = async (user: TestUser, body: string, parentId?: string) =>
      (
        (
          await post(path, user)
            .send({ body, ...(parentId ? { parentId } : {}) })
            .expect(201)
        ).body as { id: string }
      ).id

    const threaded = await add(reviewer, '답글 달린 의견')
    const reply = await add(author, '답글', threaded)
    const resolved = await add(reviewer, '해결된 의견')
    await call('put', `/comments/${resolved}/resolution`, author).expect(204)
    const plain = await add(reviewer, '남은 의견')
    const another = await add(author, '작성자 의견')

    await approve(t, actor, await subjectOf(t, reviewer.id), code, 1)
    // 승인된 버전: 작성자는 못 지우고, 관리자는 지운다
    await call('delete', `/comments/${another}`, author).expect(409)
    const byAdmin = (await get(path, admin).expect(200)).body as Listed[]
    expect(byAdmin.map((c) => [c.id, c.canDelete])).toEqual([
      [threaded, false],
      [resolved, false],
      [plain, true],
      [another, true],
    ])
    expect(byAdmin[0]?.replies[0]?.canDelete).toBe(true)

    await call('delete', `/comments/${threaded}`, admin).expect(409)
    await call('delete', `/comments/${resolved}`, admin).expect(409)
    await call('delete', `/comments/${plain}`, admin).expect(204)
    await call('delete', `/comments/${reply}`, admin).expect(204)
    await call('delete', `/comments/${threaded}`, admin).expect(204)

    const log = await ownerDb().auditEntry.findFirst({
      where: { action: 'artifact.comment_deleted', before: { path: ['commentId'], equals: plain } },
    })
    expect(log).toMatchObject({ before: { authorId: reviewer.id }, after: { by: 'admin' } })
    expect(((await get(path, admin).expect(200)).body as Listed[]).map((c) => c.id)).toEqual([
      resolved,
      another,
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
      draft({ type: 'BSL', architectArea: 'AA', divisionCode: 'COMMON' }),
    )
    await approve(t, actor, actor, prn.code, 1)
    const replacement = await kernel.create(
      actor,
      draft({ type: 'BSL', architectArea: 'AA', divisionCode: 'COMMON' }),
    )
    await approve(t, actor, actor, replacement.code, 1)
    const adr = await kernel.create(ownerActor, draft({ type: 'REV', divisionCode: 'FIN' }))
    await kernel.addReference(ownerActor, { code: adr.code, versionNo: 1 }, `${prn.code}@v1`, 'grounds')
    await approve(t, ownerActor, ownerActor, adr.code, 1)

    await kernel.deprecate(actor, prn.code, '대체 원칙으로 통합', replacement.code)
    expect(
      await ownerDb().artifactVersion.findFirst({ where: { artifact: { code: adr.code }, versionNo: 1 } }),
    ).toMatchObject({ status: 'approved', needsReviewSince: expect.any(Date) as Date })
    expect(
      await ownerDb().workItem.findMany({ where: { assigneeId: owner.id, doneAt: null } }),
    ).toMatchObject([{ kind: 'needs_review', reason: expect.stringContaining(replacement.code) as string }])
    expect(
      await ownerDb().notification.findFirst({ where: { recipientId: owner.id, kind: 'needs_review' } }),
    ).toMatchObject({ link: `/reviews/${adr.code}` })

    // 개정본이 승인되면 이전 승인본의 재검토 할 일은 끝난다
    await kernel.revise(ownerActor, adr.code)
    await approve(t, ownerActor, ownerActor, adr.code, 2)
    expect(
      await ownerDb().workItem.count({ where: { assigneeId: owner.id, kind: 'needs_review', doneAt: null } }),
    ).toBe(0)
  })

  describe('003 확장', () => {
    it('기반 관계(extends)도 상류 개정 승인 시 하위에 재검토 필요와 할 일을 만든다', async () => {
      const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'COMMON' }] })
      const owner = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const actor = await subjectOf(t, architect.id)
      const ownerActor = await subjectOf(t, owner.id)
      const kernel = kernelOf(t)
      const base = await kernel.create(
        actor,
        draft({ type: 'BSL', architectArea: 'TA', divisionCode: 'COMMON' }),
      )
      await approve(t, actor, actor, base.code, 1)
      const child = await kernel.create(
        ownerActor,
        draft({ type: 'BSL', architectArea: 'TA', divisionCode: 'FIN' }),
      )
      await kernel.addReference(ownerActor, { code: child.code, versionNo: 1 }, `${base.code}@v1`, 'extends')
      await approve(t, ownerActor, ownerActor, child.code, 1)

      await kernel.revise(actor, base.code)
      await approve(t, actor, actor, base.code, 2)

      expect(await ownerDb().artifactReference.findFirst({ where: { relation: 'extends' } })).toMatchObject({
        toVersionNo: 1,
        needsReview: true,
      })
      expect(
        await ownerDb().workItem.findMany({ where: { assigneeId: owner.id, doneAt: null } }),
      ).toMatchObject([
        { kind: 'needs_review', reason: expect.stringContaining(`${base.code}@v2`) as string },
      ])
    })

    it('댓글은 위치(anchor)를 가질 수 있고 답글은 상위 위치를 따른다', async () => {
      const author = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const actor = await subjectOf(t, author.id)
      const { code } = await kernelOf(t).create(actor, draft({ type: 'REV', divisionCode: 'FIN' }))
      const path = `/artifacts/${code}/versions/1/comments`

      const top = (await post(path, author).send({ body: '항목 의견', anchor: 'item:3' }).expect(201))
        .body as {
        id: string
        anchor: string
      }
      expect(top.anchor).toBe('item:3')
      await post(path, author).send({ body: '답글', parentId: top.id, anchor: 'item:9' }).expect(201)
      await post(path, author).send({ body: '전체 의견' }).expect(201)
      await post(path, author)
        .send({ body: '긴 위치', anchor: 'x'.repeat(41) })
        .expect(400)
      expect((await get(path, author).expect(200)).body).toMatchObject([
        { body: '항목 의견', anchor: 'item:3', replies: [{ body: '답글', anchor: 'item:3' }] },
        { body: '전체 의견', anchor: null },
      ])
    })

    it('flagNeedsReview는 승인 버전에 한 번만 재검토 필요를 붙이고 감사에 남긴다', async () => {
      const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
      const actor = await subjectOf(t, architect.id)
      const kernel = kernelOf(t)
      const { code } = await kernel.create(actor, draft({ type: 'REV', divisionCode: 'FIN' }))
      await approve(t, actor, actor, code, 1)
      const version = await ownerDb().artifactVersion.findFirstOrThrow({ where: { artifact: { code } } })
      const target = { code, versionNo: 1, versionId: version.id }

      expect(await kernel.flagNeedsReview(target, '퇴출 기한 지남')).toBe(true)
      expect(await kernel.flagNeedsReview(target, '퇴출 기한 지남')).toBe(false)
      expect(await ownerDb().artifactVersion.findUniqueOrThrow({ where: { id: version.id } })).toMatchObject({
        needsReviewSince: expect.any(Date) as Date,
      })
      expect(
        await ownerDb().auditEntry.findMany({
          where: { action: 'artifact.needs_review_flagged', targetId: code },
        }),
      ).toHaveLength(1)
    })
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
