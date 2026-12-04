import { Inject, Injectable } from '@nestjs/common'
import { Prisma } from '../../../generated/prisma/client.js'
import { isUniqueViolation } from '../../../shared/prisma/errors.js'
import type { ArtifactType, DivisionCode } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type {
  ArtifactRepository,
  Downstream,
  NewReference,
  StoredReference,
} from '../application/artifact.repository.js'
import { Artifact, type VersionState } from '../domain/artifact.js'
import { PLAIN_TEXT, type PlainTextExtractors } from '../domain/plain-text.js'
import type { ReferenceTarget } from '../domain/reference.js'

const json = (value: unknown) => value as Prisma.InputJsonValue

function versionRow(artifactId: string, v: Readonly<VersionState>) {
  return {
    id: v.id,
    artifactId,
    versionNo: v.versionNo,
    status: v.status,
    title: v.title,
    summary: v.summary,
    body: json(v.body),
    bodySchema: v.bodySchema,
    approvedBy: v.approvedBy,
    approvedAt: v.approvedAt,
    needsReviewSince: v.needsReviewSince,
    supersedesVersionId: v.supersedesVersionId,
    createdBy: v.createdBy,
    createdAt: v.createdAt,
  }
}

const LOAD_INCLUDE = {
  divisions: { select: { division: { select: { code: true } } } },
  versions: { orderBy: { versionNo: 'asc' }, include: { participants: { select: { userId: true } } } },
} as const satisfies Prisma.ArtifactInclude

type LoadedRow = Prisma.ArtifactGetPayload<{ include: typeof LOAD_INCLUDE }>

function restoreRow(row: LoadedRow): Artifact {
  return Artifact.restore(
    {
      id: row.id,
      code: row.code,
      type: row.type,
      architectArea: row.architectArea,
      divisionCodes: row.divisions.map((d) => d.division.code as DivisionCode).sort(),
      authorId: row.authorId,
      ownerId: row.ownerId,
      lifecycle: row.lifecycle,
      latestVersionNo: row.latestVersionNo,
      approvedVersionNo: row.approvedVersionNo,
      lock: row.version,
    },
    row.versions.map((v) => ({
      id: v.id,
      versionNo: v.versionNo,
      status: v.status,
      title: v.title,
      summary: v.summary,
      body: v.body,
      bodySchema: v.bodySchema,
      lock: v.version,
      approvedBy: v.approvedBy,
      approvedAt: v.approvedAt,
      needsReviewSince: v.needsReviewSince,
      supersedesVersionId: v.supersedesVersionId,
      createdBy: v.createdBy,
      createdAt: v.createdAt,
      participantIds: v.participants.map((p) => p.userId),
    })),
  )
}

@Injectable()
export class PrismaArtifactRepository implements ArtifactRepository {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(PLAIN_TEXT) private readonly text: PlainTextExtractors,
  ) {}

  async load(code: string): Promise<Artifact | null> {
    const row = await this.db.client.artifact.findUnique({ where: { code }, include: LOAD_INCLUDE })
    return row ? restoreRow(row) : null
  }

  async loadMany(codes: readonly string[]): Promise<Artifact[]> {
    if (codes.length === 0) return []
    const rows = await this.db.client.artifact.findMany({
      where: { code: { in: [...codes] } },
      include: LOAD_INCLUDE,
    })
    return rows.map(restoreRow)
  }

  async save(artifact: Artifact): Promise<void> {
    const db = this.db.client
    const s = artifact.snapshot
    const fields = {
      ownerId: s.ownerId,
      lifecycle: s.lifecycle,
      latestVersionNo: s.latestVersionNo,
      approvedVersionNo: s.approvedVersionNo,
      searchTitle: artifact.searchTitle,
      approvedTitle: artifact.approvedTitle,
      searchText: this.text.textOf(s.type, artifact.latest),
      approvedText: artifact.approved ? this.text.textOf(s.type, artifact.approved) : null,
    }
    if (artifact.isNew) {
      await db.artifact.create({
        data: {
          id: s.id,
          code: s.code,
          type: s.type,
          architectArea: s.architectArea,
          authorId: s.authorId,
          ...fields,
        },
      })
      await this.writeDivisions(s.id, s.divisionCodes)
    } else {
      const updated = await db.artifact.updateMany({
        where: { id: s.id, version: s.lock },
        data: { ...fields, version: { increment: 1 } },
      })
      if (updated.count === 0) throw new DomainError('conflict', '산출물이 먼저 변경됨')
      if (artifact.divisionsChanged) {
        await db.artifactDivision.deleteMany({ where: { artifactId: s.id } })
        await this.writeDivisions(s.id, s.divisionCodes)
      }
    }
    for (const v of artifact.addedVersions) {
      await db.artifactVersion.create({ data: versionRow(s.id, v) })
      await this.replaceParticipants(v)
    }
    for (const v of artifact.changedVersions) {
      const content = v.approvedAt
        ? {}
        : { title: v.title, summary: v.summary, body: json(v.body), bodySchema: v.bodySchema }
      const updated = await db.artifactVersion.updateMany({
        where: { id: v.id, version: v.lock },
        data: {
          ...content,
          status: v.status,
          approvedBy: v.approvedBy,
          approvedAt: v.approvedAt,
          needsReviewSince: v.needsReviewSince,
          supersedesVersionId: v.supersedesVersionId,
          version: { increment: 1 },
        },
      })
      if (updated.count === 0) throw new DomainError('conflict', '버전이 먼저 변경됨')
      await this.replaceParticipants(v)
    }
  }

  async ensureDivisions(codes: readonly DivisionCode[]): Promise<void> {
    const found = await this.db.client.division.count({ where: { code: { in: [...codes] } } })
    if (found !== new Set(codes).size)
      throw new DomainError('validation', '없는 사업부문', {
        errors: [{ field: 'divisionCodes', message: '없는 사업부문' }],
      })
  }

  private async writeDivisions(artifactId: string, codes: readonly DivisionCode[]): Promise<void> {
    const divisions = await this.db.client.division.findMany({
      where: { code: { in: [...codes] } },
      select: { id: true },
    })
    await this.db.client.artifactDivision.createMany({
      data: divisions.map((d) => ({ artifactId, divisionId: d.id })),
    })
  }

  async referenceTargets(fromVersionId: string): Promise<ReferenceTarget[]> {
    const rows = await this.db.client.$queryRaw<
      { lifecycle: 'active' | 'deprecated'; status: ReferenceTarget['status'] }[]
    >`
      SELECT a.lifecycle, v.status
      FROM artifact_reference r
      JOIN artifact a ON a.id = r.to_artifact_id
      JOIN artifact_version v ON v.artifact_id = r.to_artifact_id AND v.version_no = r.to_version_no
      WHERE r.from_version_id = ${fromVersionId}::uuid`
    return rows
  }

  async addReference(reference: NewReference): Promise<string> {
    try {
      const row = await this.db.client.artifactReference.create({ data: reference, select: { id: true } })
      return row.id
    } catch (error) {
      if (isUniqueViolation(error)) throw new DomainError('invalid-reference', '이미 같은 참조가 있음')
      throw error
    }
  }

  findReference(id: string): Promise<StoredReference | null> {
    return this.db.client.artifactReference.findUnique({
      where: { id },
      select: {
        id: true,
        fromVersionId: true,
        toArtifactId: true,
        toVersionNo: true,
        relation: true,
        createdBy: true,
      },
    })
  }

  async removeReference(id: string): Promise<void> {
    await this.db.client.artifactReference.delete({ where: { id } })
  }

  async clearReferenceFlags(fromVersionId: string): Promise<void> {
    await this.db.client.artifactReference.updateMany({
      where: { fromVersionId, needsReview: true },
      data: { needsReview: false, flaggedAt: null },
    })
  }

  async downstream(artifactId: string): Promise<Downstream[]> {
    return this.downstreamWhere(Prisma.sql`r.to_artifact_id = ${artifactId}::uuid`)
  }

  async flagReferences(artifactId: string, belowVersionNo: number, at: Date): Promise<Downstream[]> {
    await this.db.client.artifactReference.updateMany({
      where: { toArtifactId: artifactId, toVersionNo: { lt: belowVersionNo }, needsReview: false },
      data: { needsReview: true, flaggedAt: at },
    })
    return this.downstreamWhere(
      Prisma.sql`r.to_artifact_id = ${artifactId}::uuid AND r.to_version_no < ${belowVersionNo} AND r.flagged_at = ${at}`,
    )
  }

  async flagVersionsNeedingReview(versionIds: readonly string[], at: Date): Promise<string[]> {
    if (versionIds.length === 0) return []
    const rows = await this.db.client.$queryRaw<{ artifact_id: string }[]>`
      UPDATE artifact_version SET needs_review_since = ${at}, version = version + 1
      WHERE id = ANY(${[...versionIds]}::uuid[]) AND needs_review_since IS NULL AND status = 'approved'
      RETURNING artifact_id`
    const artifactIds = [...new Set(rows.map((r) => r.artifact_id))]
    if (artifactIds.length > 0)
      await this.db.client.artifact.updateMany({
        where: { id: { in: artifactIds } },
        data: { version: { increment: 1 } },
      })
    return artifactIds
  }

  private async downstreamWhere(condition: Prisma.Sql): Promise<Downstream[]> {
    const rows = await this.db.client.$queryRaw<
      {
        reference_id: string
        artifact_id: string
        code: string
        type: ArtifactType
        owner_id: string
        version_id: string
        version_no: number
        approved: boolean
      }[]
    >`
      SELECT r.id AS reference_id, a.id AS artifact_id, a.code, a.type::text AS type, a.owner_id, v.id AS version_id, v.version_no,
             (v.approved_at IS NOT NULL) AS approved
      FROM artifact_reference r
      JOIN artifact_version v ON v.id = r.from_version_id
      JOIN artifact a ON a.id = v.artifact_id
      WHERE ${condition}
      ORDER BY a.code, v.version_no`
    return rows.map((r) => ({
      referenceId: r.reference_id,
      artifactId: r.artifact_id,
      code: r.code,
      type: r.type,
      ownerId: r.owner_id,
      versionId: r.version_id,
      versionNo: r.version_no,
      approved: r.approved,
    }))
  }

  private async replaceParticipants(v: Readonly<VersionState>): Promise<void> {
    const db = this.db.client
    await db.artifactParticipant.deleteMany({
      where: { versionId: v.id, userId: { notIn: v.participantIds } },
    })
    if (v.participantIds.length > 0)
      await db.artifactParticipant.createMany({
        data: v.participantIds.map((userId) => ({ versionId: v.id, userId })),
        skipDuplicates: true,
      })
  }
}
