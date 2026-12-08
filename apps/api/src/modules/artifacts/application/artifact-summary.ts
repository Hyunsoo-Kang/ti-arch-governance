import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import {
  type ArchitectArea,
  type ArtifactType,
  authorize,
  type DivisionCode,
  type Subject,
} from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { VersionStatus } from '../domain/version-status.js'
import {
  type ArtifactSummaryView,
  type DivisionRefView,
  type ProjectRefView,
  projectRefOf,
  projectSelect,
} from './artifact-views.js'

/**
 * 목록·검색·허브가 산출물 한 줄을 그릴 때 읽는 자료(헌장 설계 원칙 6). 다른 모듈은 Prisma include 모양이 아니라
 * 이 평범한 모양만 받는다 — 열·관계가 바뀌어도 바뀌는 곳은 이 파일의 include와 변환 하나다.
 */
export interface ArtifactSummarySource {
  id: string
  code: string
  type: ArtifactType
  architectArea: ArchitectArea | null
  authorId: string
  ownerId: string
  lifecycle: 'active' | 'deprecated'
  approvedVersionNo: number | null
  projectId: string | null
  createdAt: Date
  updatedAt: Date
  /** 부문 정렬 순서대로 */
  divisions: DivisionRefView[]
  /** 고객사 범위 산출물의 고객사(053, artifact_client). 이름 순 */
  clients?: { id: string; name: string }[]
  terms: { id: string; scheme: string; code: string; label: string; active: boolean; sortOrder: number }[]
  tags: { id: string; name: string }[]
  project: ProjectRefView | null
  /** 버전 번호 오름차순 */
  versions: {
    id: string
    versionNo: number
    status: VersionStatus
    title: string
    approvedAt: Date | null
    needsReviewSince: Date | null
    createdAt: Date
    updatedAt: Date
    participantIds: string[]
  }[]
}

const summaryInclude = {
  divisions: {
    select: { division: { select: { id: true, code: true, name: true, sortOrder: true } } },
    orderBy: { division: { sortOrder: 'asc' } },
  },
  terms: {
    select: {
      term: { select: { id: true, scheme: true, code: true, label: true, active: true, sortOrder: true } },
    },
  },
  tags: { select: { tag: { select: { id: true, name: true } } } },
  clients: { select: { client: { select: { id: true, name: true } } } },
  project: { select: projectSelect },
  versions: {
    orderBy: { versionNo: 'asc' },
    select: {
      id: true,
      versionNo: true,
      status: true,
      title: true,
      approvedAt: true,
      needsReviewSince: true,
      createdAt: true,
      updatedAt: true,
      participants: { select: { userId: true } },
    },
  },
} as const satisfies Prisma.ArtifactInclude

type SummaryRow = Prisma.ArtifactGetPayload<{ include: typeof summaryInclude }>

function sourceOf(row: SummaryRow): ArtifactSummarySource {
  return {
    id: row.id,
    code: row.code,
    type: row.type,
    architectArea: row.architectArea,
    authorId: row.authorId,
    ownerId: row.ownerId,
    lifecycle: row.lifecycle,
    approvedVersionNo: row.approvedVersionNo,
    projectId: row.projectId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    divisions: row.divisions.map(({ division: d }) => ({
      id: d.id,
      code: d.code as DivisionCode,
      name: d.name,
    })),
    clients: row.clients.map((c) => c.client).sort((a, b) => a.name.localeCompare(b.name)),
    terms: row.terms.map((t) => t.term),
    tags: row.tags.map((t) => t.tag),
    project: projectRefOf(row.project),
    versions: row.versions.map(({ participants, ...v }) => ({
      ...v,
      participantIds: participants.map((p) => p.userId),
    })),
  }
}

export function summarizeArtifact(actor: Subject, row: ArtifactSummarySource): ArtifactSummaryView | null {
  const visible = row.versions.filter((v) =>
    authorize(actor, 'artifact.read', {
      type: row.type,
      architectArea: row.architectArea,
      divisionCodes: row.divisions.map((d) => d.code),
      authorId: row.authorId,
      ownerId: row.ownerId,
      participantIds: v.participantIds,
      approved: v.approvedAt !== null,
    }),
  )
  const shown = visible.at(-1)
  if (!shown) return null
  const approvedVisible = visible.some((v) => v.versionNo === row.approvedVersionNo)
  return {
    code: row.code,
    type: row.type,
    architectArea: row.architectArea,
    terms: [...row.terms].sort((a, b) => a.sortOrder - b.sortOrder).map(({ sortOrder: _s, ...term }) => term),
    tags: [...row.tags].sort((a, b) => a.name.localeCompare(b.name)),
    divisions: row.divisions.map((d) => ({ ...d })),
    clients: (row.clients ?? []).map((c) => ({ ...c })),
    project: row.project,
    title: shown.title,
    status: shown.status,
    needsReview: shown.needsReviewSince !== null,
    latestVersionNo: shown.versionNo,
    approvedVersionNo: approvedVisible ? row.approvedVersionNo : null,
    updatedAt: row.updatedAt.toISOString(),
  }
}

export interface SummaryFilter {
  ids?: readonly string[]
  type?: ArtifactType
  projectIds?: readonly string[]
}

/** 산출물 요약 자료를 읽는다. 열람 규칙은 호출 쪽이 summarizeArtifact로 행마다 적용한다 */
@Injectable()
export class ArtifactSummaries {
  constructor(@Inject(Database) private readonly db: Database) {}

  /** 조건에 맞는 산출물(최근 수정 순) */
  async find(filter: SummaryFilter): Promise<ArtifactSummarySource[]> {
    return this.findWhere({
      ...(filter.ids ? { id: { in: [...filter.ids] } } : {}),
      ...(filter.type ? { type: filter.type } : {}),
      ...(filter.projectIds ? { projectId: { in: [...filter.projectIds] } } : {}),
    })
  }

  /** 목록 쿼리 전용: 모듈 안에서만 Prisma 조건을 넘긴다 */
  async findWhere(
    where: Prisma.ArtifactWhereInput,
    page: { orderBy?: Prisma.ArtifactOrderByWithRelationInput; take?: number } = {},
  ): Promise<ArtifactSummarySource[]> {
    const rows = await this.db.client.artifact.findMany({
      where,
      include: summaryInclude,
      orderBy: page.orderBy ?? { updatedAt: 'desc' },
      ...(page.take ? { take: page.take } : {}),
    })
    return rows.map(sourceOf)
  }
}
