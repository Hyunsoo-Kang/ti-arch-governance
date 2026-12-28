import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import { readTagged } from '../../../shared/json/stored.js'
import { isUniqueViolation } from '../../../shared/prisma/errors.js'
import { Database } from '../../../shared/prisma/transaction.js'
import {
  OUTLINE_DRAFT_SCHEMA,
  OUTLINE_DRAFT_STALE_MS,
  OUTLINE_SCHEMA,
  type OutlineBody,
  type OutlineDraftBody,
  type OutlineRow,
} from '../domain/project-outline.js'

export interface OutlineRecord {
  rows: OutlineRow[]
  version: number
  updatedBy: string
  updatedAt: Date
}

export interface OutlineDraftRecord {
  runId: string
  status: 'running' | 'ready' | 'failed'
  body: OutlineDraftBody | null
  documentTitle: string | null
  createdAt: Date
}

const json = (value: unknown) => value as Prisma.InputJsonValue

@Injectable()
export class ProjectOutlineStore {
  constructor(@Inject(Database) private readonly db: Database) {}

  async outline(projectId: string): Promise<OutlineRecord | null> {
    const row = await this.db.client.projectOutline.findUnique({ where: { projectId } })
    return row
      ? {
          rows: readTagged<OutlineBody>(row.body, OUTLINE_SCHEMA).rows,
          version: row.version,
          updatedBy: row.updatedBy,
          updatedAt: row.updatedAt,
        }
      : null
  }

  /** version(처음이면 0)이 지금과 다르면 false. 새 버전은 늘 version + 1 */
  async save(projectId: string, version: number, rows: OutlineRow[], userId: string): Promise<boolean> {
    const data = {
      body: json({ schema: OUTLINE_SCHEMA, rows } satisfies OutlineBody),
      version: version + 1,
      updatedBy: userId,
      updatedAt: new Date(),
    }
    if (version > 0) {
      const { count } = await this.db.client.projectOutline.updateMany({
        where: { projectId, version },
        data,
      })
      return count === 1
    }
    const { count } = await this.db.client.projectOutline.createMany({
      data: [{ projectId, ...data }],
      skipDuplicates: true,
    })
    return count === 1
  }

  /** 멈춘 초안은 실패로 읽는다 */
  async draft(projectId: string, now = new Date()): Promise<OutlineDraftRecord | null> {
    const row = await this.db.client.projectOutlineDraft.findUnique({ where: { projectId } })
    if (!row) return null
    const stale = row.status === 'running' && now.getTime() - row.createdAt.getTime() > OUTLINE_DRAFT_STALE_MS
    return {
      runId: row.runId,
      status: stale ? 'failed' : row.status,
      body: row.body === null ? null : readTagged<OutlineDraftBody>(row.body, OUTLINE_DRAFT_SCHEMA),
      documentTitle: row.documentTitle,
      createdAt: row.createdAt,
    }
  }

  /** 새 초안 자리를 잡는다. 이미 쓰는 중이면 false. 끝난 초안은 새 것으로 바뀐다 */
  async startDraft(input: {
    projectId: string
    runId: string
    documentTitle: string | null
    createdBy: string
  }): Promise<boolean> {
    const staleBefore = new Date(Date.now() - OUTLINE_DRAFT_STALE_MS)
    await this.db.client.projectOutlineDraft.deleteMany({
      where: {
        projectId: input.projectId,
        OR: [{ status: { not: 'running' } }, { createdAt: { lt: staleBefore } }],
      },
    })
    try {
      await this.db.client.projectOutlineDraft.create({ data: input })
      return true
    } catch (error) {
      if (isUniqueViolation(error)) return false
      throw error
    }
  }

  /** 그 사이 버렸거나 새로 시작했으면 아무것도 바꾸지 않는다 */
  async finishDraft(runId: string, body: OutlineDraftBody | null): Promise<void> {
    await this.db.client.projectOutlineDraft.updateMany({
      where: { runId, status: 'running' },
      data: body ? { status: 'ready', body: json(body) } : { status: 'failed' },
    })
  }

  async removeDraft(projectId: string, runId: string): Promise<void> {
    await this.db.client.projectOutlineDraft.deleteMany({ where: { projectId, runId } })
  }
}
