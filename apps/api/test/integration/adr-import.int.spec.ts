import { readFile } from 'node:fs/promises'
import ExcelJS from 'exceljs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_CRON_SECRET, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { divisionId, ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

const endpoint = '/api/v1/adrs/bulk-imports/preview'

async function workbook(scope: string, system?: string, count = 1) {
  const template = await readFile(
    new URL('../../../web/public/templates/adr-import-v1.xlsx', import.meta.url),
  )
  const book = new ExcelJS.Workbook()
  await book.xlsx.load(Uint8Array.from(template).buffer)
  const sheet = book.getWorksheet('ADR')
  if (!sheet) throw new Error('ADR 템플릿 시트 없음')
  for (let i = 1; i <= count; i += 1) {
    sheet.getRow(i + 1).values = [`A${String(i).padStart(3, '0')}`, `이벤트 전달 ${i}`, 'TA', scope, system]
  }
  return Buffer.from(await book.xlsx.writeBuffer())
}

describe('ADR XLSX 등록 미리보기', () => {
  let app: TestApp

  beforeAll(async () => {
    app = await createTestApp()
  })
  beforeEach(resetDatabase)
  afterAll(async () => {
    await app.close()
  })

  const upload = (user: TestUser, file: Buffer) =>
    app
      .http()
      .post(endpoint)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', user.cookie)
      .attach('file', file, 'adr.xlsx')

  const confirm = (user: TestUser, id: string) =>
    app
      .http()
      .post(`/api/v1/adrs/bulk-imports/${id}/commit`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', user.cookie)

  const previewId = async (user: TestUser, count = 1) =>
    ((await upload(user, await workbook('금융', undefined, count)).expect(200)).body as { importId: string })
      .importId

  it('일괄 등록한 제안도 기존 인수·검토·승인 흐름을 따른다', async () => {
    const proposer = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const architectGrant = { role: 'architect', area: 'TA', division: 'FIN' } as const
    const owner = await createUser({ grants: [architectGrant] })
    const reviewer = await createUser({ grants: [architectGrant] })
    const book = new ExcelJS.Workbook()
    await book.xlsx.load(Uint8Array.from(await workbook('금융')).buffer)
    const adr = book.getWorksheet('ADR')
    const options = book.getWorksheet('대안')
    if (!adr || !options) throw new Error('ADR 템플릿 시트 없음')
    adr.getRow(2).getCell('G').value = '주문 처리와 후속 알림을 분리한다.'
    adr.getRow(2).getCell('I').value = 'ASYNC'
    adr.getRow(2).getCell('J').value = '후속 장애와 재처리를 분리한다.'
    options.getRow(2).values = ['A001', 'HTTP', '동기 HTTP']
    options.getRow(3).values = ['A001', 'ASYNC', '비동기 이벤트']
    const preview = await upload(proposer, Buffer.from(await book.xlsx.writeBuffer())).expect(200)
    const { importId } = preview.body as { importId: string }
    const created = await confirm(proposer, importId).expect(200)
    const [row] = created.body as { code: string; proposal: boolean }[]
    if (!row) throw new Error('ADR 일괄 등록 결과 없음')
    expect(row.proposal).toBe(true)
    const target = `/api/v1/adrs/${row.code}`
    const post = (user: TestUser, path: string) =>
      app
        .http()
        .post(target + path)
        .set('Origin', TEST_ORIGIN)
        .set('Cookie', user.cookie)
    await post(owner, '/takeover').expect(200)
    await post(owner, '/versions/1/review-request')
      .send({ reviewerIds: [reviewer.id] })
      .expect(201)
    await post(reviewer, '/versions/1/decisions').send({ decision: 'approve' }).expect(200)
    const version = await app
      .http()
      .get(target + '/versions/1')
      .set('Cookie', owner.cookie)
      .expect(200)
    expect(version.body).toMatchObject({
      status: 'approved',
      decision: { optionNo: 2, optionName: '비동기 이벤트' },
    })
  })

  it('예약 정리는 만료된 배치만 삭제하고 등록된 ADR을 유지한다', async () => {
    const user = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const expiredPreview = await previewId(user)
    const expiredResult = await previewId(user)
    const activePreview = await previewId(user)
    const activeResult = await previewId(user)
    await confirm(user, expiredResult).expect(200)
    await confirm(user, activeResult).expect(200)
    await ownerDb().adrImportBatch.updateMany({
      where: { id: { in: [expiredPreview, expiredResult] } },
      data: { expiresAt: new Date(0) },
    })

    const cleanup = () => app.http().get('/api/v1/internal/cron/adr-import-cleanup')
    await cleanup().expect(401)
    await cleanup().set('Authorization', 'Bearer invalid-secret').expect(401)
    expect(await ownerDb().adrImportBatch.count()).toBe(4)
    await cleanup().set('Authorization', `Bearer ${TEST_CRON_SECRET}`).expect(200, { deleted: 2 })
    await cleanup().set('Authorization', `Bearer ${TEST_CRON_SECRET}`).expect(200, { deleted: 0 })
    const remaining = await ownerDb().adrImportBatch.findMany({ select: { id: true } })
    expect(new Set(remaining.map(({ id }) => id))).toEqual(new Set([activePreview, activeResult]))
    expect(await ownerDb().artifact.count({ where: { type: 'ADR' } })).toBe(2)
    await confirm(user, activeResult).expect(200)
  })

  it('별칭을 활성 시스템에 연결하고 ADR 없이 요청자 소유 배치만 저장한다', async () => {
    const user = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    await ownerDb().system.create({
      data: {
        name: '주문 플랫폼',
        normalizedName: '주문플랫폼',
        aliases: ['주문'],
        normalizedAliases: ['주문'],
        divisionId: await divisionId('FIN'),
        createdBy: user.id,
      },
    })
    const result = await upload(user, await workbook('금융', '주문')).expect(200)
    const body = result.body as { importId: string; warnings: { address: string }[] }
    expect(typeof body.importId).toBe('string')
    expect(body.warnings.map(({ address }) => address)).toContain('G2')
    expect(result.body).toMatchObject({
      errors: [],
      items: [{ adrKey: 'A001', scopeLabel: '금융', systems: ['주문 플랫폼'], proposal: true }],
    })
    expect(await ownerDb().artifact.count()).toBe(0)
    const [batch] = await ownerDb().adrImportBatch.findMany()
    expect(batch).toMatchObject({ createdBy: user.id, adrCount: 1, status: 'ready' })
  })

  it('인가와 시스템 오류에 셀 위치를 붙이고 배치를 만들지 않는다', async () => {
    const user = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const result = await upload(user, await workbook('항공', '미등록 시스템')).expect(200)
    expect(result.body).toMatchObject({
      errors: [expect.objectContaining({ address: 'D2' }), expect.objectContaining({ address: 'E2' })],
    })
    expect(result.body).not.toHaveProperty('importId')
    expect(await ownerDb().adrImportBatch.count()).toBe(0)
  })

  it('작성 역할이 없는 사용자와 비로그인 요청을 제한한다', async () => {
    const user = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
    const file = await workbook('금융')
    await upload(user, file).expect(403)
    await app.http().post(endpoint).set('Origin', TEST_ORIGIN).attach('file', file, 'adr.xlsx').expect(401)
  })

  it('최대 10건을 동시에 확정해도 동일한 ADR 번호를 반환하고 입력은 제거한다', async () => {
    const user = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const id = await previewId(user, 10)
    const [first, second] = await Promise.all([confirm(user, id).expect(200), confirm(user, id).expect(200)])
    expect(first.body).toEqual(second.body)
    const rows = first.body as { adrKey: string; code: string; versionNo: number; proposal: boolean }[]
    expect(rows).toHaveLength(10)
    expect(rows[0]).toMatchObject({ adrKey: 'A001', code: 'ADR-0001', versionNo: 1, proposal: true })
    expect(rows[9]).toMatchObject({ adrKey: 'A010', code: 'ADR-0010', versionNo: 1, proposal: true })
    expect(await ownerDb().artifact.count()).toBe(10)
    expect(await ownerDb().adrImportBatch.findUniqueOrThrow({ where: { id } })).toMatchObject({
      status: 'committed',
      payload: null,
    })
  })

  it('다른 소유자, 만료 및 미리보기 뒤 권한 회수를 검증한다', async () => {
    const user = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const other = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const expired = await previewId(user)
    const ready = await previewId(user)
    await confirm(other, ready).expect(404)
    await ownerDb().adrImportBatch.update({ where: { id: expired }, data: { expiresAt: new Date(0) } })
    await confirm(user, expired).expect(409)
    await ownerDb().roleAssignment.updateMany({ where: { userId: user.id }, data: { revokedAt: new Date() } })
    await confirm(user, ready).expect(403)
    expect(await ownerDb().artifact.count()).toBe(0)
  })

  it('미리보기에서 고른 시스템이 사용 중지되면 다시 검증하도록 한다', async () => {
    const user = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const system = await ownerDb().system.create({
      data: {
        name: '주문 플랫폼',
        normalizedName: '주문플랫폼',
        divisionId: await divisionId('FIN'),
        createdBy: user.id,
      },
    })
    const preview = await upload(user, await workbook('금융', system.name)).expect(200)
    const { importId } = preview.body as { importId: string }
    await ownerDb().system.update({ where: { id: system.id }, data: { active: false } })
    await confirm(user, importId).expect(409)
    expect(await ownerDb().artifact.count()).toBe(0)
  })

  it('두 번째 ADR 저장에 실패하면 첫 ADR과 연결·감사·알림도 롤백한다', async () => {
    const user = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const id = await previewId(user, 2)
    await ownerDb().$executeRaw`
      UPDATE adr_import_batch
      SET payload = jsonb_set(payload, '{1,create,title}', to_jsonb(repeat('a', 121)))
      WHERE id = ${id}::uuid
    `
    await confirm(user, id).expect(400)
    expect(await ownerDb().artifact.count()).toBe(0)
    expect(await ownerDb().artifactVersion.count()).toBe(0)
    expect(
      await ownerDb().auditEntry.count({ where: { action: { in: ['artifact.created', 'adr.created'] } } }),
    ).toBe(0)
    expect(await ownerDb().workItem.count()).toBe(0)
    expect(await ownerDb().notification.count()).toBe(0)
    expect(await ownerDb().adrImportBatch.findUniqueOrThrow({ where: { id } })).toMatchObject({
      status: 'ready',
      result: null,
    })
  })
})
