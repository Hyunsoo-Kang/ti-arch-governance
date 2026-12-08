import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { zipSync } from 'fflate'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

const PDF = Buffer.from('%PDF-1.7\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n')
const XLSX = Buffer.from(
  zipSync({ '[Content_Types].xml': new Uint8Array([60]), 'xl/workbook.xml': new Uint8Array([60]) }),
)

type Revision = { id: string; revision: number; fileName: string; uploadedBy: { name: string } | null }
type Series = { seriesId: string; kind: string; title: string; latest: Revision; previous: Revision[] }
type List = { canManage: boolean; series: Series[] }

describe('프로젝트 문서 (052)', () => {
  let t: TestApp
  let admin: TestUser
  let finArch: TestUser
  let finSales: TestUser
  let airArch: TestUser
  let projectId: string
  let storageDir: string

  const call = (method: 'get' | 'post' | 'delete', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)

  const issue = (user: TestUser, body: Record<string, unknown>) =>
    call('post', `/projects/${projectId}/documents`, user).send({
      kind: 'rfp',
      title: 'AI기반 애플리케이션 현대화 RFP',
      fileName: 'rfp.pdf',
      mediaType: 'pdf',
      sizeBytes: PDF.byteLength,
      ...body,
    })

  const put = (user: TestUser, url: string, file: Buffer) =>
    t
      .http()
      .put(url)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', user.cookie)
      .set('Content-Type', 'application/octet-stream')
      .send(file)

  const upload = async (user: TestUser, body: Record<string, unknown> = {}, file = PDF) => {
    const { id, uploadUrl } = (await issue(user, { sizeBytes: file.byteLength, ...body }).expect(201))
      .body as {
      id: string
      uploadUrl: string
    }
    await put(user, uploadUrl, file).expect(204)
    return { id, confirm: () => call('post', `/projects/${projectId}/documents/${id}/confirm`, user) }
  }

  const list = async (user: TestUser) =>
    (await call('get', `/projects/${projectId}/documents`, user).expect(200)).body as List

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), 'tig-project-docs-'))
    t = await createTestApp({ OBJECT_STORAGE: 'local', LOCAL_STORAGE_DIR: storageDir })
  })
  afterAll(async () => {
    await t.close()
    await rm(storageDir, { recursive: true, force: true })
  })
  beforeEach(async () => {
    await resetDatabase()
    admin = await createUser({ grants: [{ role: 'admin' }] })
    finArch = await createUser({
      grants: [{ role: 'architect', division: 'FIN', area: 'TA' }],
      name: '금융 아키텍트',
    })
    finSales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
    airArch = await createUser({ grants: [{ role: 'architect', division: 'AIR', area: 'TA' }] })
    projectId = (
      (
        await call('post', '/projects', admin)
          .send({ divisionCode: 'FIN', code: 'EOS', name: '현대화' })
          .expect(201)
      ).body as { id: string }
    ).id
  })

  it('올리고 확인하면 목록에 나오고, 새 판은 판 번호가 붙고 지난 판이 남는다', async () => {
    const first = await upload(finArch)
    expect((await list(finArch)).series).toEqual([])
    await first.confirm().expect(200)
    const seriesId = (await list(finArch)).series[0]?.seriesId ?? ''
    const second = await upload(finArch, { seriesId, kind: 'other', title: '무시됨', fileName: 'rfp-v2.pdf' })
    await second.confirm().expect(200)

    const got = await list(finSales)
    expect(got.canManage).toBe(false)
    expect(got.series).toHaveLength(1)
    expect(got.series[0]).toMatchObject({
      kind: 'rfp',
      title: 'AI기반 애플리케이션 현대화 RFP',
      latest: { revision: 2, fileName: 'rfp-v2.pdf', uploadedBy: { name: '금융 아키텍트' } },
      previous: [{ revision: 1, fileName: 'rfp.pdf' }],
    })
    const audit = await ownerDb().auditEntry.findMany({ where: { action: 'project_document.uploaded' } })
    expect(audit).toHaveLength(2)
  })

  it('관리자·부문 아키텍트·리드·PM만 올리고, 부문 밖 사람은 프로젝트도 문서도 못 본다', async () => {
    await issue(finSales, {}).expect(403)
    await issue(airArch, {}).expect(404)
    await call('get', `/projects/${projectId}/documents`, airArch).expect(404)
    const pm = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    const project = (await call('get', `/projects/${projectId}`, admin).expect(200)).body as { etag: string }
    await call('patch' as 'post', `/projects/${projectId}`, admin)
      .set('If-Match', project.etag)
      .send({ pmId: pm.id })
      .expect(200)
    await (await upload(pm)).confirm().expect(200)
    expect((await list(pm)).canManage).toBe(true)
    await (await upload(admin, { kind: 'minutes', title: '착수 회의록' })).confirm().expect(200)
    expect((await list(finSales)).series).toHaveLength(2)
  })

  it('형식이 확장자와 다르면 거절하고 자리를 지운다(판 번호가 비지 않는다)', async () => {
    const wrong = await upload(finArch, { fileName: 'a.xlsx', mediaType: 'xlsx' }, PDF)
    const rejected = await wrong.confirm().expect(422)
    expect(rejected.body).toMatchObject({ reason: 'type' })
    expect(await ownerDb().projectDocument.count()).toBe(0)
    const xlsx = await upload(
      finArch,
      { fileName: '서버목록.xlsx', mediaType: 'xlsx', kind: 'deliverable', title: '서버 목록' },
      XLSX,
    )
    await xlsx.confirm().expect(200)
    expect((await list(finArch)).series[0]?.latest).toMatchObject({ revision: 1, fileName: '서버목록.xlsx' })
  })

  it('내려받기는 감사에 남고, 보관한 판은 목록에서 빠지며 앞 판이 최신이 된다', async () => {
    const a = await upload(finArch)
    await a.confirm().expect(200)
    const seriesId = (await list(finArch)).series[0]?.seriesId ?? ''
    const b = await upload(finArch, { seriesId })
    await b.confirm().expect(200)

    const res = await call('get', `/projects/${projectId}/documents/${b.id}/download`, finSales).expect(302)
    expect(res.headers['location']).toBeTruthy()
    const downloaded = await ownerDb().auditEntry.findMany({
      where: { action: 'project_document.downloaded' },
    })
    expect(downloaded).toHaveLength(1)
    expect(downloaded[0]?.actorId).toBe(finSales.id)

    await call('delete', `/projects/${projectId}/documents/${b.id}`, finSales).expect(403)
    await call('delete', `/projects/${projectId}/documents/${b.id}`, finArch).expect(204)
    const after = await list(finArch)
    expect(after.series[0]).toMatchObject({ latest: { revision: 1 }, previous: [] })
    await call('get', `/projects/${projectId}/documents/${b.id}/download`, finSales).expect(404)
    await call('get', `/projects/${projectId}/documents/${b.id}/download`, admin).expect(302)
    expect(await ownerDb().auditEntry.count({ where: { action: 'project_document.archived' } })).toBe(1)
  })

  it('남이 올린 자리는 확인할 수 없다', async () => {
    const mine = await upload(finArch)
    await call('post', `/projects/${projectId}/documents/${mine.id}/confirm`, admin).expect(404)
    await mine.confirm().expect(200)
    await mine.confirm().expect(409)
  })
})
