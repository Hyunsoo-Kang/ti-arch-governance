import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { approve, draft, errorCode, kernelOf, subjectOf } from '../support/artifacts.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

describe('산출물 커널 (US3)', () => {
  let t: TestApp
  const get = (path: string, user: TestUser) =>
    t.http().get(`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  it('동시에 50건을 만들어도 ID가 겹치지 않는다(R7)', async () => {
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const actor = await subjectOf(t, architect.id)
    const created = await Promise.all(
      Array.from({ length: 50 }, (_, i) =>
        kernelOf(t).create(actor, draft({ type: 'ADR', divisionCode: 'FIN', title: `결정 ${i}` })),
      ),
    )
    const codes = created.map((c) => c.code)
    expect(new Set(codes).size).toBe(50)
    expect(codes.every((code) => /^ADR-\d{4}$/.test(code))).toBe(true)
    const prn = await kernelOf(t).create(
      actor,
      draft({ type: 'BSL', architectArea: 'TA', divisionCode: 'FIN' }),
    )
    expect(prn.code).toBe('BSL-TA-0001')
    expect(await errorCode(kernelOf(t).create(actor, draft({ type: 'BSL', divisionCode: 'FIN' })))).toBe(
      'validation',
    )
  })

  it('승인된 버전 본문은 DB에서도 바꿀 수 없다(FR-020)', async () => {
    const architect = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'FIN' }] })
    const actor = await subjectOf(t, architect.id)
    const { code } = await kernelOf(t).create(actor, draft({ type: 'ADR', divisionCode: 'FIN' }))
    await approve(t, actor, actor, code, 1)
    await expect(
      ownerDb().$executeRaw`UPDATE artifact_version SET title = '몰래 수정' WHERE approved_at IS NOT NULL`,
    ).rejects.toThrow()
    await expect(ownerDb().$executeRaw`DELETE FROM artifact WHERE code = ${code}`).rejects.toThrow()
    expect(await errorCode(kernelOf(t).editDraft(actor, code, 1, 1, { title: 'x' }))).toBe(
      'immutable-version',
    )
  })

  it('초안 동시 저장은 나중 저장을 거부한다(FR-025)', async () => {
    const architect = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'FIN' }] })
    const actor = await subjectOf(t, architect.id)
    const { code } = await kernelOf(t).create(actor, draft({ type: 'ADR', divisionCode: 'FIN' }))
    await kernelOf(t).editDraft(actor, code, 1, 0, { title: '먼저 저장' })
    expect(await errorCode(kernelOf(t).editDraft(actor, code, 1, 0, { title: '나중 저장' }))).toBe('conflict')
  })

  it('상위 새 버전이 승인되면 하위 승인 버전에 재검토 표시와 담당자 할 일이 생긴다(R9)', async () => {
    const common = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'COMMON' }] })
    const fin = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'FIN' }] })
    const commonActor = await subjectOf(t, common.id)
    const finActor = await subjectOf(t, fin.id)
    const kernel = kernelOf(t)

    const prn = await kernel.create(
      commonActor,
      draft({ type: 'BSL', architectArea: 'AA', divisionCode: 'COMMON' }),
    )
    await approve(t, commonActor, commonActor, prn.code, 1)
    const adr = await kernel.create(
      finActor,
      draft({ type: 'ADR', divisionCode: 'FIN', title: '메시지 브로커' }),
    )
    await kernel.addReference(finActor, { code: adr.code, versionNo: 1 }, `${prn.code}@v1`, 'grounds')
    await approve(t, finActor, finActor, adr.code, 1)

    const v2 = await kernel.revise(commonActor, prn.code)
    expect(v2).toMatchObject({ versionNo: 2, created: true })
    await approve(t, commonActor, commonActor, prn.code, 2)

    const versions = await ownerDb().artifactVersion.findMany({
      where: { artifact: { code: { in: [prn.code, adr.code] } } },
      include: { artifact: { select: { code: true } } },
      orderBy: [{ artifactId: 'asc' }, { versionNo: 'asc' }],
    })
    const byKey = Object.fromEntries(versions.map((v) => [`${v.artifact.code}@v${v.versionNo}`, v]))
    expect(byKey[`${prn.code}@v1`]?.status).toBe('superseded')
    expect(byKey[`${prn.code}@v2`]).toMatchObject({
      status: 'approved',
      supersedesVersionId: byKey[`${prn.code}@v1`]?.id,
    })
    expect(byKey[`${adr.code}@v1`]?.status).toBe('approved')
    expect(byKey[`${adr.code}@v1`]?.needsReviewSince).toBeInstanceOf(Date)
    expect(await ownerDb().artifactReference.findFirst()).toMatchObject({ needsReview: true, toVersionNo: 1 })
    expect(await ownerDb().workItem.findMany()).toMatchObject([
      { assigneeId: fin.id, kind: 'needs_review', doneAt: null },
    ])
    expect(await ownerDb().notification.count({ where: { recipientId: fin.id } })).toBe(1)

    const links = await get(`/artifacts/${adr.code}/links`, fin).expect(200)
    expect(links.body).toMatchObject({
      upstream: [
        { citation: `${prn.code}@v1`, needsReview: true, accessible: true, targetStatus: 'superseded' },
      ],
    })

    await kernel.clearNeedsReview(finActor, adr.code, 1, '검토 완료, 영향 없음', 'reason')
    expect(
      (await ownerDb().artifactVersion.findFirstOrThrow({ where: { artifact: { code: adr.code } } }))
        .needsReviewSince,
    ).toBeNull()
    expect(await ownerDb().workItem.count({ where: { doneAt: null } })).toBe(0)
  })

  it('대체·폐기된 대상은 새로 참조할 수 없고 그런 참조가 있으면 승인할 수 없다(FR-023)', async () => {
    const architect = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'COMMON' }] })
    const actor = await subjectOf(t, architect.id)
    const kernel = kernelOf(t)
    const prn = await kernel.create(
      actor,
      draft({ type: 'BSL', architectArea: 'AA', divisionCode: 'COMMON' }),
    )
    await approve(t, actor, actor, prn.code, 1)
    const adr = await kernel.create(actor, draft({ type: 'ADR', divisionCode: 'COMMON' }))
    await kernel.addReference(actor, { code: adr.code, versionNo: 1 }, `${prn.code}@v1`, 'grounds')
    await kernel.revise(actor, prn.code)
    await approve(t, actor, actor, prn.code, 2)

    const other = await kernel.create(actor, draft({ type: 'ADR', divisionCode: 'COMMON' }))
    expect(
      await errorCode(
        kernel.addReference(actor, { code: other.code, versionNo: 1 }, `${prn.code}@v1`, 'grounds'),
      ),
    ).toBe('invalid-reference')
    await kernel.transition(actor, adr.code, 1, 'in_review')
    expect(await errorCode(kernel.transition(actor, adr.code, 1, 'approved'))).toBe('invalid-reference')
  })

  it('목록은 유형·부문·상태·재검토로 거르고 권한 밖은 보이지 않는다(FR-015a)', async () => {
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const delivery = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const sales = await createUser({ grants: [{ role: 'sales', division: 'AIR' }] })
    const unassigned = await createUser()
    const actor = await subjectOf(t, architect.id)
    const kernel = kernelOf(t)
    const approved = await kernel.create(actor, draft({ type: 'ADR', divisionCode: 'FIN', title: '승인본' }))
    await approve(t, actor, actor, approved.code, 1)
    const pending = await kernel.create(actor, draft({ type: 'ADR', divisionCode: 'FIN', title: '초안' }))
    await kernel.create(actor, draft({ type: 'BSL', architectArea: 'TA', divisionCode: 'FIN' }))

    const codes = async (user: TestUser, query = '') =>
      ((await get(`/artifacts${query}`, user).expect(200)).body as { items: { code: string }[] }).items.map(
        (i) => i.code,
      )

    expect(await codes(architect)).toHaveLength(3)
    expect(await codes(architect, '?type=ADR&status=draft')).toEqual([pending.code])
    expect(await codes(architect, '?divisionCode=AIR')).toEqual([])
    expect(await codes(delivery)).toEqual([approved.code])
    expect(await codes(sales)).toEqual([])
    expect(await codes(unassigned)).toEqual([])

    await kernel.setParticipants(actor, pending.code, 1, [delivery.id])
    expect(await codes(delivery)).toEqual([pending.code, approved.code])
    await get(`/artifacts/${pending.code}`, delivery).expect(200)

    const page = await get('/artifacts?limit=2', architect).expect(200)
    const next = (page.body as { nextCursor: string }).nextCursor
    expect(next).toBeTruthy()
    expect((await get(`/artifacts?limit=2&cursor=${next}`, architect).expect(200)).body).toMatchObject({
      items: [{}],
      nextCursor: null,
    })
  })

  it('단건 조회는 버전·인용·작성자를 주고 권한 없는 링크는 제목을 가린다', async () => {
    const common = await createUser({
      grants: [{ role: 'architect', area: 'AA', division: 'COMMON' }],
      name: '공통아키',
    })
    const fin = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'FIN' }] })
    const sales = await createUser({ grants: [{ role: 'sales', division: 'AIR' }] })
    const kernel = kernelOf(t)
    const commonActor = await subjectOf(t, common.id)
    const finActor = await subjectOf(t, fin.id)
    const prn = await kernel.create(
      commonActor,
      draft({ type: 'BSL', architectArea: 'AA', divisionCode: 'COMMON', title: '클라우드 우선' }),
    )
    await approve(t, commonActor, commonActor, prn.code, 1)
    const adr = await kernel.create(
      finActor,
      draft({ type: 'ADR', divisionCode: 'FIN', title: '비공개 결정' }),
    )
    await kernel.addReference(finActor, { code: adr.code, versionNo: 1 }, `${prn.code}@v1`, 'applies')

    const detail = await get(`/artifacts/${prn.code}`, sales).expect(200)
    expect(detail.body).toMatchObject({
      code: prn.code,
      type: 'BSL',
      architectArea: 'AA',
      divisions: [{ code: 'COMMON' }],
      author: { id: common.id, name: '공통아키', active: true },
      lifecycle: 'active',
      approvedVersionNo: 1,
      versions: [{ versionNo: 1, status: 'approved', title: '클라우드 우선' }],
      readOnly: true,
    })
    const version = await get(`/artifacts/${prn.code}/versions/1`, sales).expect(200)
    expect(version.body).toMatchObject({
      citation: `${prn.code}@v1`,
      status: 'approved',
      approvedBy: { id: common.id },
      body: { text: '본문' },
    })
    const links = await get(`/artifacts/${prn.code}/links`, sales).expect(200)
    expect(links.body).toEqual({
      upstream: [],
      downstream: [
        {
          citation: `${adr.code}@v1`,
          title: null,
          relation: 'applies',
          needsReview: false,
          accessible: false,
          targetStatus: null,
        },
      ],
    })
    await get('/artifacts/NOT-A-CODE', sales).expect(404)
    await get(`/artifacts/${prn.code}/versions/9`, sales).expect(404)
  })

  it('폐기하면 승인 버전도 폐기되고 하위 담당자에게 알리며 감사에 남는다(FR-024)', async () => {
    const architect = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'COMMON' }] })
    const delivery = await createUser({ grants: [{ role: 'delivery', division: 'COMMON' }] })
    const fin = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'FIN' }] })
    const actor = await subjectOf(t, architect.id)
    const kernel = kernelOf(t)
    const prn = await kernel.create(
      actor,
      draft({ type: 'BSL', architectArea: 'AA', divisionCode: 'COMMON' }),
    )
    await approve(t, actor, actor, prn.code, 1)
    const finActor = await subjectOf(t, fin.id)
    const adr = await kernel.create(finActor, draft({ type: 'ADR', divisionCode: 'FIN' }))
    await kernel.addReference(finActor, { code: adr.code, versionNo: 1 }, `${prn.code}@v1`, 'grounds')

    const post = (user: TestUser) =>
      t
        .http()
        .post(`/api/v1/artifacts/${prn.code}/deprecate`)
        .set('Origin', TEST_ORIGIN)
        .set('Cookie', user.cookie)
    await post(delivery).send({ reason: '정리' }).expect(403)
    const res = await post(architect).send({ reason: '클라우드 원칙으로 통합' }).expect(200)
    expect(res.body).toMatchObject({ lifecycle: 'deprecated', versions: [{ status: 'deprecated' }] })
    expect(await ownerDb().notification.findMany({ where: { recipientId: fin.id } })).toMatchObject([
      { kind: 'needs_review' },
    ])
    expect(await ownerDb().workItem.findMany({ where: { assigneeId: fin.id, doneAt: null } })).toMatchObject([
      { kind: 'needs_review' },
    ])
    expect(
      await ownerDb().artifactReference.findMany({
        where: {
          toArtifactId: (await ownerDb().artifact.findUniqueOrThrow({ where: { code: prn.code } })).id,
        },
      }),
    ).toMatchObject([{ needsReview: true }])
    expect(await ownerDb().auditEntry.findMany({ where: { action: 'artifact.deprecated' } })).toMatchObject([
      { targetId: prn.code, actorId: architect.id, after: { reason: '클라우드 원칙으로 통합' } },
    ])
    await post(architect).send({ reason: '다시' }).expect(409)
    const other = await kernel.create(finActor, draft({ type: 'ADR', divisionCode: 'FIN' }))
    expect(
      await errorCode(
        kernel.addReference(finActor, { code: other.code, versionNo: 1 }, `${prn.code}@v1`, 'grounds'),
      ),
    ).toBe('invalid-reference')
  })
})
