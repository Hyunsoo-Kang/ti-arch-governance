import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ExcelJS from 'exceljs'
import { zipSync } from 'fflate'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { InlineRunner } from '../../src/modules/advisor/infrastructure/inline-runner.js'
import { ScriptedModel } from '../../src/modules/advisor/infrastructure/scripted-model.js'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { principleV2Rest } from '../support/principle-fields.js'
import { createUser, type TestUser } from '../support/session.js'

type Row = {
  id: string
  level: number
  title: string
  gist: string
  fromRfp: boolean
  principles: string[]
}
type View = {
  canEdit: boolean
  etag: string
  rows: Row[]
  updatedBy: string | null
  principles: { code: string; requirementId: string | null; status: string }[]
  draft: { id: string; status: string; rows: Row[]; notes: string[]; tocFound: boolean } | null
}

const text = new TextEncoder()
const DOCX = Buffer.from(
  zipSync({
    '[Content_Types].xml': text.encode(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
    ),
    'word/document.xml': text.encode(
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>제안서 목차 1. 제안 개요</w:t></w:r></w:p></w:body></w:document>',
    ),
  }),
)

const row = (id: string, level: number, principles: string[] = []): Row => ({
  id,
  level,
  title: `제목 ${id}`,
  gist: '',
  fromRfp: false,
  principles,
})

describe('프로젝트 제안서 목차 (072)', () => {
  let t: TestApp
  let storageDir: string
  let admin: TestUser
  let ta: TestUser
  let sales: TestUser
  let member: TestUser
  let airTa: TestUser
  let projectId: string
  let codes: string[]

  const call = (method: 'get' | 'post' | 'put' | 'delete' | 'patch', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const path = (rest = '') => `/projects/${projectId}/outline${rest}`
  const view = async (user: TestUser) => (await call('get', path(), user).expect(200)).body as View
  const save = (user: TestUser, etag: string, rows: Row[], draftId?: string) =>
    call('put', path(), user)
      .set('If-Match', etag)
      .send({ rows, ...(draftId ? { draftId } : {}) })
  const settle = () => t.app.get(InlineRunner).settle()

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), 'tig-outline-'))
    t = await createTestApp({
      AI_PROVIDER: 'scripted',
      OBJECT_STORAGE: 'local',
      LOCAL_STORAGE_DIR: storageDir,
    })
  })
  afterAll(async () => {
    await t.close()
    await rm(storageDir, { recursive: true, force: true })
  })
  beforeEach(async () => {
    await resetDatabase()
    await ownerDb().aiSettings.upsert({ where: { id: 1 }, update: { enabled: true }, create: { id: 1 } })
    admin = await createUser({ grants: [{ role: 'admin' }] })
    ta = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
    member = await createUser({ grants: [{ role: 'delivery', division: 'FIN' }] })
    airTa = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })
    const client = (
      (await call('post', '/clients', admin).send({ divisionCode: 'FIN', name: '고객 생명' }).expect(201))
        .body as { id: string }
    ).id
    projectId = (
      (
        await call('post', '/projects', admin)
          .send({ divisionCode: 'FIN', code: 'EOS', name: '현대화', clientId: client })
          .expect(201)
      ).body as { id: string }
    ).id
    codes = []
    for (const name of ['[REQ-10] 전환', '[REQ-2] 가용성', '[REQ-3] 보안'])
      codes.push(
        (
          (
            await call('post', '/principles', ta)
              .send({
                area: 'TA',
                name,
                scope: { kind: 'clients', ids: [client] },
                statement: '일정에 맞춘다',
                projectCode: 'FIN/EOS',
                ...principleV2Rest,
              })
              .expect(201)
          ).body as { code: string }
        ).code,
      )
  })

  async function uploadRfp(): Promise<string> {
    const { id, uploadUrl } = (
      await call('post', `/projects/${projectId}/documents`, ta)
        .send({
          kind: 'rfp',
          title: 'RFP',
          fileName: 'rfp.docx',
          mediaType: 'docx',
          sizeBytes: DOCX.byteLength,
        })
        .expect(201)
    ).body as { id: string; uploadUrl: string }
    await t
      .http()
      .put(uploadUrl)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', ta.cookie)
      .set('Content-Type', 'application/octet-stream')
      .send(DOCX)
      .expect(204)
    await call('post', `/projects/${projectId}/documents/${id}/confirm`, ta).expect(200)
    return id
  }

  it('원칙을 요구사항 번호 순으로 주고, 저장하면 etag가 오르며 늦은 저장은 409', async () => {
    const first = await view(ta)
    expect(first).toMatchObject({ canEdit: true, etag: '"0"', rows: [], draft: null })
    expect(first.principles.map((p) => p.requirementId)).toEqual(['REQ-2', 'REQ-3', 'REQ-10'])

    const rows = [row('a', 1), row('b', 2, [codes[0] ?? ''])]
    expect((await save(ta, first.etag, rows).expect(200)).body).toEqual({ etag: '"1"' })
    await save(ta, first.etag, rows).expect(409)
    await save(ta, '"1"', [row('a', 2)]).expect(400)
    await save(ta, '"1"', [row('a', 1, ['PRN-TA-9999'])]).expect(400)
    expect((await view(ta)).rows).toEqual(rows)
  })

  it('프로젝트를 못 보면 404, 볼 수만 있으면 저장 403. 영업은 못 보는 초안 원칙을 지우지 않고 고친다', async () => {
    await call('get', path(), airTa).expect(404)
    const seen = await view(member)
    expect(seen.canEdit).toBe(false)
    await save(member, seen.etag, [row('a', 1)]).expect(403)
    await call('post', path('/draft'), member).send({}).expect(403)

    await save(ta, '"0"', [row('a', 1, codes)]).expect(200)
    const forSales = await view(sales)
    expect(forSales.canEdit).toBe(true)
    expect(forSales.principles).toEqual([])
    await save(sales, forSales.etag, [{ ...row('a', 1, codes), title: '영업이 고침' }]).expect(200)
    expect((await view(ta)).rows[0]).toMatchObject({ title: '영업이 고침', principles: codes })
  })

  it('AI 초안: RFP와 원칙을 보내고, 적용 전에는 저장된 목차가 바뀌지 않는다', async () => {
    const rfp = await uploadRfp()
    await save(ta, '"0"', [row('mine', 1)]).expect(200)
    const document = { id: rfp, sendMode: 'masked_text', confirmedUnmasked: false }
    const { id } = (
      await call('post', path('/draft'), ta).send({ document, instruction: '전환을 강조' }).expect(202)
    ).body as { id: string }
    await settle()

    const sent = t.app.get(ScriptedModel).calls.at(-1)
    const body = (sent?.parts ?? []).flatMap((p) => (p.type === 'text' ? [p.text] : [])).join('\n')
    for (const piece of ['제안서 목차 1. 제안 개요', '전환을 강조', ...codes]) expect(body).toContain(piece)

    const ready = await view(ta)
    expect(ready.rows.map((r) => r.id)).toEqual(['mine'])
    expect(ready.draft).toMatchObject({ id, status: 'ready', tocFound: true })
    const placed = ready.draft?.rows.flatMap((r) => r.principles) ?? []
    expect(placed).toHaveLength(2)
    expect(placed).not.toContain('PRN-TA-9999')
    expect((await view(member)).draft).toBeNull()

    await save(ta, ready.etag, ready.draft?.rows ?? [], id).expect(200)
    const applied = await view(ta)
    expect(applied.draft).toBeNull()
    expect(applied.rows).toHaveLength(4)
    expect(
      await ownerDb().auditEntry.count({ where: { action: 'project_document.sent_to_ai', targetId: rfp } }),
    ).toBe(1)
  })

  it('쓰는 중에는 또 시작할 수 없고, 실패는 failed로 보이며 버릴 수 있다', async () => {
    t.app.get(ScriptedModel).next({ steps: [], noSubmit: true })
    const { id } = (await call('post', path('/draft'), ta).send({}).expect(202)).body as { id: string }
    await settle()
    expect((await view(ta)).draft).toMatchObject({ id, status: 'failed', rows: [] })

    await ownerDb().projectOutlineDraft.update({ where: { projectId }, data: { status: 'running' } })
    await call('post', path('/draft'), ta).send({}).expect(409)
    await ownerDb().projectOutlineDraft.update({
      where: { projectId },
      data: { createdAt: new Date(Date.now() - 600_000) },
    })
    expect((await view(ta)).draft?.status).toBe('failed')
    await call('delete', path(`/draft/${id}`), ta).expect(204)
    expect((await view(ta)).draft).toBeNull()
  })

  it('외부 전송이 막힌 부문과 하루 한도를 거부한다', async () => {
    const division = await ownerDb().division.findUniqueOrThrow({ where: { code: 'FIN' } })
    await ownerDb().aiDivisionPolicy.create({
      data: { divisionId: division.id, externalTransfer: false, updatedBy: admin.id },
    })
    expect((await call('post', path('/draft'), ta).send({})).status).toBeGreaterThanOrEqual(400)
    await ownerDb().aiDivisionPolicy.deleteMany()
    await ownerDb().auditEntry.createMany({
      data: Array.from({ length: 20 }, () => ({
        action: 'project_outline.draft_requested',
        actorId: ta.id,
        targetType: 'project',
        targetId: projectId,
        traceId: 'test',
      })),
    })
    await call('post', path('/draft'), ta).send({}).expect(429)
  })

  it('조견표: 요구사항마다 장·절을 적고 빠진 요구사항은 미배치로 남긴다', async () => {
    await call('get', path('/export'), ta).expect(409)
    await save(ta, '"0"', [row('a', 1), row('b', 2, [codes[0] ?? '']), row('c', 1, [codes[0] ?? ''])]).expect(
      200,
    )
    await call('post', path('/contents/draft'), ta)
      .send({ rowIds: ['b'] })
      .expect(202)
    await settle()
    const res = await call('get', path('/export'), ta)
      .buffer(true)
      .parse((r, done) => {
        const chunks: Buffer[] = []
        r.on('data', (c: Buffer) => chunks.push(c))
        r.on('end', () => done(null, Buffer.concat(chunks)))
      })
      .expect(200)
    const book = new ExcelJS.Workbook()
    await book.xlsx.load(res.body as never)
    const matrix = book.getWorksheet('조견표')
    const values = [2, 3, 4].map((n) => [1, 2, 4, 5].map((c) => matrix?.getRow(n).getCell(c).value))
    expect(values).toEqual([
      ['REQ-2', '가용성', '', '미배치'],
      ['REQ-3', '보안', '', '미배치'],
      ['REQ-10', '전환', '1.1 제목 b\n2 제목 c', ''],
    ])
    expect(book.getWorksheet('제안서 목차')?.getRow(3).getCell(1).value).toBe('1.1')
    const pages = book.getWorksheet('제안서 내용')
    expect([2, 3].map((n) => pages?.getRow(n).getCell(2).value)).toEqual(['제목 b (1/2)', '제목 b (2/2)'])
  })

  type Content = {
    rowId: string
    etag: string
    status: string
    catchphrase: string
    pages: { topic: string; lines: string[] }[]
    canUndo: boolean
  }
  const contentsOf = async (user: TestUser) =>
    ((await call('get', path(), user).expect(200)).body as { contents: Content[] }).contents
  const contentOf = async (user: TestUser, id: string) => (await contentsOf(user)).find((c) => c.rowId === id)
  const write = (user: TestUser, rowIds: string[]) =>
    call('post', path('/contents/draft'), user).send({ rowIds, instruction: '이관을 강조' })

  it('항목별 내용: AI가 캐치프레이즈와 장표를 쓰고, 많으면 나누며, 다시 쓴 것은 되돌린다', async () => {
    await save(ta, '"0"', [row('a', 1), row('b', 2, [codes[0] ?? '']), row('c', 2)]).expect(200)
    await write(member, ['b']).expect(403)
    await write(ta, ['b', 'zzz']).expect(400)
    expect((await write(ta, ['b', 'c']).expect(202)).body).toEqual({
      rowIds: expect.arrayContaining(['b', 'c']) as string[],
    })
    await settle()
    const sent = t.app.get(ScriptedModel).calls.at(-1)
    const body = (sent?.parts ?? []).flatMap((p) => (p.type === 'text' ? [p.text] : [])).join('\n')
    for (const piece of ['[REQ-10] 전환', '이관을 강조', '1.1 제목 b']) expect(body).toContain(piece)

    const first = await contentOf(member, 'b')
    expect(first).toMatchObject({ status: 'ready', canUndo: false, etag: '"1"' })
    expect(first?.pages.map((p) => p.lines.length)).toEqual([4, 4])

    const mine = { catchphrase: '사람이 쓴 말', pages: [{ topic: '', lines: ['하나'] }] }
    const put = (etag: string, id = 'b') =>
      call('put', path(`/contents/${id}`), ta)
        .set('If-Match', etag)
        .send(mine)
    await put('"0"').expect(409)
    await put('"1"').expect(200)
    await put('"0"', 'zzz').expect(404)
    await put('"0"', 'a').expect(200)

    await write(ta, ['b']).expect(202)
    await settle()
    expect(await contentOf(ta, 'b')).toMatchObject({ canUndo: true, catchphrase: '각본: 멈추지 않는 전환' })
    await call('post', path('/contents/b/undo'), member).expect(403)
    const undone = await call('post', path('/contents/b/undo'), ta).expect(200)
    expect(undone.body).toMatchObject({ catchphrase: '사람이 쓴 말', canUndo: true })
    await call('post', path('/contents/a/undo'), ta).expect(409)

    // 목차에서 지운 줄의 내용은 같이 없어진다
    await save(ta, '"1"', [row('a', 1), row('c', 2)]).expect(200)
    expect((await contentsOf(ta)).map((c) => c.rowId).sort()).toEqual(['a', 'c'])
  })

  it('항목별 내용: 실패하면 있던 내용을 지키고, 쓰는 중인 줄은 못 고치며, 멈춘 줄은 다시 쓸 수 있다', async () => {
    await save(ta, '"0"', [row('a', 1)]).expect(200)
    const mine = { catchphrase: '지킬 말', pages: [] }
    await call('put', path('/contents/a'), ta).set('If-Match', '"0"').send(mine).expect(200)
    t.app.get(ScriptedModel).next({ steps: [], noSubmit: true })
    await write(ta, ['a']).expect(202)
    await settle()
    expect(await contentOf(ta, 'a')).toMatchObject({ status: 'failed', catchphrase: '지킬 말', etag: '"1"' })

    const where = { projectId_rowId: { projectId, rowId: 'a' } }
    await ownerDb().projectOutlineContent.update({
      where,
      data: { status: 'running', startedAt: new Date() },
    })
    await write(ta, ['a']).expect(409)
    await call('put', path('/contents/a'), ta).set('If-Match', '"1"').send(mine).expect(409)
    await ownerDb().projectOutlineContent.update({
      where,
      data: { startedAt: new Date(Date.now() - 600_000) },
    })
    expect((await contentOf(ta, 'a'))?.status).toBe('failed')
    await write(ta, ['a']).expect(202)
    await settle()
    expect((await contentOf(ta, 'a'))?.status).toBe('ready')
  })

  it('제안서 목록: 시작한 것과 아직인 것을 나누고, 장마다 쓴 장표와 원칙 배치를 센다', async () => {
    type Item = { projectId: string; [key: string]: unknown }
    const shelf = async (user: TestUser, query = '') =>
      (await call('get', `/project-proposals${query}`, user).expect(200)).body as {
        items: Item[]
        total: number
      }
    expect((await shelf(ta, '?started=true')).total).toBe(0)
    expect((await shelf(ta, '?started=false')).items[0]).toMatchObject({
      projectId,
      started: false,
      clientName: '고객 생명',
      principles: 3,
      placed: 0,
      chapters: [],
      updatedAt: null,
    })

    await save(ta, '"0"', [row('a', 1), row('b', 2, [codes[0] ?? '']), row('c', 2), row('d', 1)]).expect(200)
    await write(ta, ['b']).expect(202)
    await settle()
    expect((await shelf(ta, '?started=false')).total).toBe(0)
    expect((await shelf(ta, `?started=true&q=${encodeURIComponent('생명')}`)).items[0]).toMatchObject({
      canEdit: true,
      placed: 1,
      principles: 3,
      chapters: [
        { id: 'a', title: '제목 a', items: [2, 0] },
        { id: 'd', title: '제목 d', items: [0] },
      ],
    })
    // 내용만 고쳐도 최근에 고친 것이 되고, 목차 etag는 그대로다
    const before = (await shelf(ta)).items[0]?.['updatedAt'] as string
    await call('put', path('/contents/c'), ta)
      .set('If-Match', '"0"')
      .send({ catchphrase: '새 말', pages: [] })
      .expect(200)
    expect(((await shelf(ta)).items[0]?.['updatedAt'] as string) > before).toBe(true)
    expect((await view(ta)).etag).toBe('"1"')
    expect((await shelf(member, `?projectId=${projectId}`)).items[0]).toMatchObject({ canEdit: false })
    expect((await shelf(airTa)).total).toBe(0)
    expect((await shelf(ta, '?q=없는고객')).total).toBe(0)
  })
})
