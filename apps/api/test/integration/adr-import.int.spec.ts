import { mkdir, mkdtemp, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import ExcelJS from 'exceljs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_CRON_SECRET, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { divisionId, ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

const endpoint = '/api/v1/adrs/bulk-imports/preview'
const uploadsEndpoint = '/api/v1/adrs/bulk-imports/uploads'
const xlsxMediaType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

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
  let storageDir: string

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), 'tig-adr-import-'))
    app = await createTestApp({ OBJECT_STORAGE: 'local', LOCAL_STORAGE_DIR: storageDir })
  })
  beforeEach(resetDatabase)
  afterAll(async () => {
    await app.close()
    if (storageDir) await rm(storageDir, { recursive: true, force: true })
  })

  const confirm = (user: TestUser, id: string) =>
    app
      .http()
      .post(`/api/v1/adrs/bulk-imports/${id}/commit`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', user.cookie)

  const previewId = async (user: TestUser, count = 1) =>
    ((await upload(user, await workbook('금융', undefined, count))).body as { importId: string }).importId

  const reserve = (user: TestUser, sizeBytes: number) =>
    app
      .http()
      .post(uploadsEndpoint)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', user.cookie)
      .send({ fileName: 'adr.xlsx', mediaType: xlsxMediaType, sizeBytes })

  const reserveFile = async (user: TestUser, file: Buffer) =>
    (await reserve(user, file.byteLength).expect(201)).body as { uploadId: string; uploadUrl: string }

  const putFile = (user: TestUser, url: string, file: Buffer) =>
    app
      .http()
      .put(url)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', user.cookie)
      .set('Content-Type', xlsxMediaType)
      .send(file)

  const previewUpload = (user: TestUser, uploadId: string) =>
    app.http().post(endpoint).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie).send({ uploadId })

  const upload = async (user: TestUser, file: Buffer) => {
    const { uploadId, uploadUrl } = await reserveFile(user, file)
    await putFile(user, uploadUrl, file).expect(204)
    return previewUpload(user, uploadId).expect(200)
  }

  const expectNoImport = async () => {
    expect(await ownerDb().adrImportBatch.count()).toBe(0)
    expect(await ownerDb().artifact.count()).toBe(0)
  }

  it('작성 권한이 없는 사용자는 업로드를 예약할 수 없다', async () => {
    const user = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
    await reserve(user, 1024).expect(403)
    expect(await ownerDb().adrImportUpload.count()).toBe(0)
    await expectNoImport()
  })

  it('미전송·만료·다른 사용자 업로드는 미리보기 배치를 만들지 않는다', async () => {
    const grant = { role: 'delivery', division: 'FIN' } as const
    const user = await createUser({ grants: [grant] })
    const other = await createUser({ grants: [grant] })
    const file = await workbook('금융')
    const { uploadId, uploadUrl } = await reserveFile(user, file)
    await previewUpload(user, uploadId).expect(409)
    await putFile(user, uploadUrl, file).expect(204)
    const forbidden = await previewUpload(other, uploadId).expect(404)
    expect(forbidden.body).not.toHaveProperty('items')
    expect(forbidden.body).not.toHaveProperty('objectKey')
    await ownerDb().adrImportUpload.update({ where: { id: uploadId }, data: { expiresAt: new Date(0) } })
    await previewUpload(user, uploadId).expect(409)
    await expectNoImport()
  })

  it('예약 때 선언한 크기와 관계없이 실제 2 MiB 초과 객체를 거절한다', async () => {
    const user = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const { uploadId } = await reserveFile(user, await workbook('금융'))
    const row = await ownerDb().adrImportUpload.findUniqueOrThrow({ where: { id: uploadId } })
    const path = join(storageDir, row.objectKey)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, Buffer.alloc(2 * 1024 * 1024 + 1))
    await previewUpload(user, uploadId).expect(400)
    await expectNoImport()
  })

  it('서명 만료 뒤에도 유효한 예약은 배치 한 건을 만들고 확정은 예약 만료와 독립적이다', async () => {
    const user = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const file = await workbook('금융')
    const { uploadId, uploadUrl } = await reserveFile(user, file)
    await putFile(user, uploadUrl, file).expect(204)
    await ownerDb().adrImportUpload.update({
      where: { id: uploadId },
      data: { signedExpiresAt: new Date(0) },
    })
    const [first, second] = await Promise.all([
      previewUpload(user, uploadId).expect(200),
      previewUpload(user, uploadId).expect(200),
    ])
    expect(first.body).toEqual(second.body)
    const { importId } = first.body as { importId: string }
    expect(await ownerDb().adrImportBatch.findMany({ select: { id: true, uploadId: true } })).toEqual([
      { id: importId, uploadId },
    ])
    expect(await ownerDb().artifact.count()).toBe(0)
    await ownerDb().adrImportUpload.update({ where: { id: uploadId }, data: { expiresAt: new Date(0) } })
    await previewUpload(user, uploadId).expect(409)
    await confirm(user, importId).expect(200)
    expect(await ownerDb().artifact.count()).toBe(1)
  })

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
    const preview = await upload(proposer, Buffer.from(await book.xlsx.writeBuffer()))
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
    await cleanup()
      .set('Authorization', `Bearer ${TEST_CRON_SECRET}`)
      .expect(200, { deleted: 2, cleanedUploads: 0, failedUploads: 0 })
    await cleanup()
      .set('Authorization', `Bearer ${TEST_CRON_SECRET}`)
      .expect(200, { deleted: 0, cleanedUploads: 0, failedUploads: 0 })
    const remaining = await ownerDb().adrImportBatch.findMany({ select: { id: true } })
    expect(new Set(remaining.map(({ id }) => id))).toEqual(new Set([activePreview, activeResult]))
    expect(await ownerDb().artifact.count({ where: { type: 'ADR' } })).toBe(2)
    await confirm(user, activeResult).expect(200)
  })

  it('일일 정리는 만료된 ADR Excel 사본을 지우고 파일 삭제 실패는 다음 실행에서 다시 시도한다', async () => {
    const user = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const file = await workbook('금융')
    const reserve = async (put: boolean) => {
      const { uploadId, uploadUrl } = await reserveFile(user, file)
      if (put) await putFile(user, uploadUrl, file).expect(204)
      const row = await ownerDb().adrImportUpload.findUniqueOrThrow({ where: { id: uploadId } })
      return { uploadId, path: join(storageDir, row.objectKey) }
    }
    const processed = await reserve(true)
    const unused = await reserve(true)
    const signed = await reserve(true)
    const fresh = await reserve(true)
    const failed = await reserve(false)
    const missing = await reserve(false)
    const { importId } = (await previewUpload(user, processed.uploadId).expect(200)).body as {
      importId: string
    }
    await confirm(user, importId).expect(200)
    // 파일 경로에 디렉터리를 두어 첫 삭제만 실패시킨다.
    await mkdir(failed.path, { recursive: true })
    const elapsed = new Date(0)
    await ownerDb().adrImportUpload.updateMany({
      where: { id: { in: [processed.uploadId, unused.uploadId, failed.uploadId, missing.uploadId] } },
      data: { expiresAt: elapsed, cleanupAfter: elapsed, signedExpiresAt: elapsed },
    })
    await ownerDb().adrImportUpload.update({
      where: { id: signed.uploadId },
      data: { expiresAt: elapsed, cleanupAfter: elapsed },
    })
    const cleanup = () =>
      app
        .http()
        .get('/api/v1/internal/cron/adr-import-cleanup')
        .set('Authorization', `Bearer ${TEST_CRON_SECRET}`)
    await cleanup().expect(200, { deleted: 0, cleanedUploads: 3, failedUploads: 1 })
    await expect(readFile(processed.path)).rejects.toMatchObject({ code: 'ENOENT' })
    await expect(readFile(unused.path)).rejects.toMatchObject({ code: 'ENOENT' })
    expect(await readFile(signed.path)).toEqual(file)
    expect(await readFile(fresh.path)).toEqual(file)
    const record = (id: string) => ownerDb().adrImportUpload.findUniqueOrThrow({ where: { id } })
    const cleaned = await record(processed.uploadId)
    expect(cleaned.cleanedAt).toBeInstanceOf(Date)
    expect(cleaned.previewResult).toBeNull()
    expect((await record(missing.uploadId)).cleanedAt).toBeInstanceOf(Date)
    expect((await record(failed.uploadId)).cleanedAt).toBeNull()
    expect(await ownerDb().artifact.count({ where: { type: 'ADR' } })).toBe(1)
    await confirm(user, importId).expect(200)
    await rmdir(failed.path)
    await cleanup().expect(200, { deleted: 0, cleanedUploads: 1, failedUploads: 0 })
    await cleanup().expect(200, { deleted: 0, cleanedUploads: 0, failedUploads: 0 })
    expect((await record(failed.uploadId)).cleanedAt).toBeInstanceOf(Date)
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
    const result = await upload(user, await workbook('금융', '주문'))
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
    const result = await upload(user, await workbook('항공', '미등록 시스템'))
    expect(result.body).toMatchObject({
      errors: [expect.objectContaining({ address: 'D2' }), expect.objectContaining({ address: 'E2' })],
    })
    expect(result.body).not.toHaveProperty('importId')
    expect(await ownerDb().adrImportBatch.count()).toBe(0)
  })

  it('비로그인 미리보기 요청을 제한한다', async () => {
    await app
      .http()
      .post(endpoint)
      .set('Origin', TEST_ORIGIN)
      .send({ uploadId: crypto.randomUUID() })
      .expect(401)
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
    await ownerDb().roleAssignment.updateMany({
      where: { userId: user.id },
      data: { revokedAt: new Date(), revokedBy: user.id },
    })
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
    const preview = await upload(user, await workbook('금융', system.name))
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
