import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { formatCitation } from '../domain/artifact-code.js'
import { ArtifactReader, userRef } from './artifact-reader.js'
import type { ArtifactVersionView } from './artifact-views.js'

@Injectable()
export class GetVersionQuery {
  constructor(@Inject(ArtifactReader) private readonly reader: ArtifactReader) {}

  async execute(actor: Subject, code: string, versionNo: number): Promise<ArtifactVersionView> {
    const { artifact, versions } = await this.reader.visible(actor, code)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) throw new DomainError('not-found', '버전 없음')
    const users = await this.reader.users([version.approvedBy])
    const supersedes = artifact.versions.find((v) => v.id === version.supersedesVersionId)
    return {
      code,
      versionNo,
      citation: formatCitation(code, versionNo),
      status: version.status,
      needsReview: version.needsReviewSince !== null,
      title: version.title,
      summary: version.summary,
      body: version.body,
      bodySchema: version.bodySchema,
      approvedBy: version.approvedBy ? userRef(users, version.approvedBy) : null,
      approvedAt: version.approvedAt?.toISOString() ?? null,
      supersedes: supersedes ? formatCitation(code, supersedes.versionNo) : null,
      createdAt: version.createdAt.toISOString(),
    }
  }
}
