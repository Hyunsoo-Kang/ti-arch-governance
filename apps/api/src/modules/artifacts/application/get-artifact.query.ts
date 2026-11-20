import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { can, resourceOf } from './artifact-access.js'
import { ArtifactReader, userRef } from './artifact-reader.js'
import { type ArtifactDetailView, etagOf } from './artifact-views.js'

@Injectable()
export class GetArtifactQuery {
  constructor(@Inject(ArtifactReader) private readonly reader: ArtifactReader) {}

  async execute(actor: Subject, code: string): Promise<ArtifactDetailView> {
    const { artifact, versions } = await this.reader.visible(actor, code)
    const s = artifact.snapshot
    const latest = versions[versions.length - 1] ?? artifact.latest
    const [users, division] = await Promise.all([
      this.reader.users([s.authorId, s.ownerId]),
      this.reader.division(s.divisionId),
    ])
    const approvedVisible = versions.some((v) => v.versionNo === s.approvedVersionNo)
    return {
      code: s.code,
      type: s.type,
      architectArea: s.architectArea,
      division,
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
      terms: [],
      tags: [],
      readOnly: !can(actor, 'artifact.write', resourceOf(s, latest)),
      etag: etagOf(s.lock),
    }
  }
}
