import { Inject, Injectable } from '@nestjs/common'
import { Prisma } from '../../../generated/prisma/client.js'
import { readTagged } from '../../../shared/json/stored.js'
import { Database } from '../../../shared/prisma/transaction.js'
import {
  OUTLINE_CONTENT_SCHEMA,
  type OutlineContentBody,
  type OutlineContentRecord,
} from '../domain/outline-content.js'
import { OUTLINE_DRAFT_STALE_MS } from '../domain/project-outline.js'

const json = (value: unknown) => value as Prisma.InputJsonValue
const staleBefore = () => new Date(Date.now() - OUTLINE_DRAFT_STALE_MS)
/** AI가 쓰는 중이 아닌 줄. 멈춘 것은 쓰는 중으로 보지 않는다 */
const idle = (): Prisma.ProjectOutlineContentWhereInput => ({
  OR: [{ status: { not: 'running' } }, { startedAt: { lt: staleBefore() } }],
})

/** 072 목차 줄마다의 내용. 줄마다 따로 저장해 목차 저장과 부딪치지 않는다 */
@Injectable()
export class OutlineContentStore {
  constructor(@Inject(Database) private readonly db: Database) {}

  async list(projectId: string, rowId?: string): Promise<OutlineContentRecord[]> {
    const rows = await this.db.client.projectOutlineContent.findMany({
      where: { projectId, ...(rowId ? { rowId } : {}) },
    })
    const stale = staleBefore()
    return rows.map((row) => ({
      rowId: row.rowId,
      status: row.status === 'running' && row.startedAt && row.startedAt < stale ? 'failed' : row.status,
      body: row.body === null ? null : readTagged<OutlineContentBody>(row.body, OUTLINE_CONTENT_SCHEMA),
      hasPrevious: row.previous !== null,
      version: row.version,
    }))
  }

  /** 줄마다 장표 수(캐치프레이즈만 있으면 1). 본문은 읽지 않는다 */
  async pageCounts(projectIds: string[]): Promise<Map<string, Map<string, number>>> {
    const out = new Map(projectIds.map((id) => [id, new Map<string, number>()]))
    if (projectIds.length === 0) return out
    const rows = await this.db.client.$queryRaw<{ project_id: string; row_id: string; pages: number }[]>`
      SELECT project_id::text, row_id,
        GREATEST(jsonb_array_length(body->'pages'),
          CASE WHEN body->>'catchphrase' <> '' THEN 1 ELSE 0 END)::int AS pages
      FROM project_outline_content
      WHERE body IS NOT NULL AND project_id::text = ANY(${projectIds})`
    for (const row of rows) out.get(row.project_id)?.set(row.row_id, row.pages)
    return out
  }

  /** version(없던 줄은 0)이 다르거나 AI가 쓰는 중이면 false */
  async save(
    key: { projectId: string; rowId: string },
    version: number,
    body: OutlineContentBody,
    userId: string,
  ): Promise<boolean> {
    if (version === 0) await this.reserve(key.projectId, [key.rowId], userId)
    const { count } = await this.db.client.projectOutlineContent.updateMany({
      where: { ...key, version, ...idle() },
      data: {
        status: 'ready',
        body: json(body),
        version: version + 1,
        updatedBy: userId,
        updatedAt: new Date(),
      },
    })
    if (count === 1) await this.touch(key.projectId, userId)
    return count === 1
  }

  /** 지금 내용과 AI가 쓰기 전 내용을 맞바꾼다 */
  async swap(projectId: string, rowId: string, userId: string): Promise<boolean> {
    const count = await this.db.client.$executeRaw`
      UPDATE project_outline_content
      SET body = previous, previous = body, status = 'ready', version = version + 1,
          updated_by = ${userId}::uuid, updated_at = now()
      WHERE project_id = ${projectId}::uuid AND row_id = ${rowId} AND previous IS NOT NULL
        AND (status <> 'running' OR started_at < ${staleBefore()})`
    if (count === 1) await this.touch(projectId, userId)
    return count === 1
  }

  /** AI가 쓸 줄을 잡는다. 이미 쓰는 중인 줄은 빼고 잡은 줄만 돌려준다 */
  async claim(projectId: string, rowIds: string[], runId: string, userId: string): Promise<string[]> {
    await this.reserve(projectId, rowIds, userId)
    await this.db.client.projectOutlineContent.updateMany({
      where: { projectId, rowId: { in: rowIds }, ...idle() },
      data: { status: 'running', runId, startedAt: new Date() },
    })
    const claimed = await this.db.client.projectOutlineContent.findMany({
      where: { projectId, runId },
      select: { rowId: true },
    })
    return claimed.map((c) => c.rowId)
  }

  /** 그 사이 줄을 지웠거나 다시 시작했으면 아무것도 바꾸지 않는다 */
  async finish(
    projectId: string,
    runId: string,
    rowId: string,
    body: OutlineContentBody,
    userId: string,
  ): Promise<void> {
    const count = await this.db.client.$executeRaw`
      UPDATE project_outline_content
      SET previous = body, body = ${JSON.stringify(body)}::jsonb, status = 'ready', version = version + 1,
          updated_by = ${userId}::uuid, updated_at = now()
      WHERE run_id = ${runId}::uuid AND row_id = ${rowId} AND status = 'running'`
    if (count === 1) await this.touch(projectId, userId)
  }

  /** 못 쓴 줄. 있던 내용은 그대로다 */
  async fail(runId: string, rowIds: string[]): Promise<void> {
    await this.db.client.projectOutlineContent.updateMany({
      where: { runId, rowId: { in: rowIds }, status: 'running' },
      data: { status: 'failed' },
    })
  }

  /** 목차에서 없어진 줄의 내용을 지운다 */
  async prune(projectId: string, keep: string[]): Promise<void> {
    await this.db.client.projectOutlineContent.deleteMany({ where: { projectId, rowId: { notIn: keep } } })
  }

  /** 내용을 고친 것도 제안서를 고친 것이다(목록의 수정 날짜·순서). 목차 버전은 그대로 둔다 */
  private async touch(projectId: string, userId: string): Promise<void> {
    await this.db.client.projectOutline.updateMany({
      where: { projectId },
      data: { updatedAt: new Date(), updatedBy: userId },
    })
  }

  private async reserve(projectId: string, rowIds: string[], userId: string): Promise<void> {
    await this.db.client.projectOutlineContent.createMany({
      data: rowIds.map((rowId) => ({ projectId, rowId, updatedBy: userId })),
      skipDuplicates: true,
    })
  }
}
