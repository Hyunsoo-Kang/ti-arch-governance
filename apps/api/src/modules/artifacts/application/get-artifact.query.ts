import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { can, resourceOf } from './artifact-access.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { ArtifactReader, userRef } from './artifact-reader.js'
import { type ArtifactDetailView, etagOf, projectRefOf, projectSelect } from './artifact-views.js'

@Injectable()
export class GetArtifactQuery {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(Database) private readonly db: Database,
  ) {}

  async execute(actor: Subject, code: string): Promise<ArtifactDetailView> {
    const { artifact, versions } = await this.reader.visible(actor, code)
    const s = artifact.snapshot
    const latest = versions[versions.length - 1] ?? artifact.latest
    const [users, divisions, terms, tags, own] = await Promise.all([
      this.reader.users([s.authorId, s.ownerId]),
      this.reader.divisions(s.divisionCodes),
      this.db.client.artifactTerm.findMany({
        where: { artifactId: s.id },
        select: { term: { select: { id: true, scheme: true, code: true, label: true, active: true } } },
        orderBy: { term: { sortOrder: 'asc' } },
      }),
      this.db.client.artifactTag.findMany({
        where: { artifactId: s.id },
        select: { tag: { select: { id: true, name: true } } },
        orderBy: { tag: { name: 'asc' } },
      }),
      this.db.client.artifact.findUniqueOrThrow({
        where: { id: s.id },
        select: { project: { select: projectSelect } },
      }),
    ])
    const approvedVisible = versions.some((v) => v.versionNo === s.approvedVersionNo)
    return {
      code: s.code,
      type: s.type,
      architectArea: s.architectArea,
      divisions,
      author: userRef(users, s.authorId),
      owner: userRef(users, s.ownerId),
      lifecycle: s.lifecycle,
      latestVersionNo: latest.versionNo,
      approvedVersionNo: approvedVisible ? s.approvedVersionNo : null,
      versions: versions.map((v) => ({
        versionNo: v.versionNo,
        status: v.status,
        needsReview: v.needsReviewSince !== null,
        title: v.title,
        approvedAt: v.approvedAt?.toISOString() ?? null,
      })),
      terms: terms.map((t) => t.term),
      tags: tags.map((t) => t.tag),
      project: projectRefOf(own.project),
      readOnly: !can(actor, 'artifact.write', resourceOf(s, latest)),
      etag: etagOf(s.lock),
    }
  }
}
