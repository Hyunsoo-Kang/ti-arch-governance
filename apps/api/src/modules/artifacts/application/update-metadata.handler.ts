import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { TaxonomyService } from '../../taxonomy/index.js'
import { can, resourceOf } from './artifact-access.js'
import { ArtifactProjects } from './artifact-projects.js'
import { ArtifactReader } from './artifact-reader.js'
import { etagOf } from './artifact-views.js'

export interface MetadataChange {
  termIds?: string[] | undefined
  tags?: string[] | undefined
  /** 007: `{부문}/{코드}` 또는 null(해제) */
  projectCode?: string | null | undefined
}

@Injectable()
export class UpdateMetadataHandler {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(TaxonomyService) private readonly taxonomy: TaxonomyService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
    @Inject(ArtifactProjects) private readonly projects: ArtifactProjects,
  ) {}

  async execute(
    actor: Subject,
    code: string,
    ifMatch: string | undefined,
    change: MetadataChange,
  ): Promise<void> {
    if (!ifMatch)
      throw new DomainError('validation', 'If-Match 헤더가 필요합니다', {
        errors: [{ field: 'If-Match', message: '필요합니다' }],
      })
    if (change.termIds === undefined && change.tags === undefined && change.projectCode === undefined)
      throw new DomainError('validation', '변경할 값이 없습니다', {
        errors: [{ field: 'termIds', message: '변경할 값이 없습니다' }],
      })
    const { artifact, versions } = await this.reader.visible(actor, code)
    const latest = versions[versions.length - 1] ?? artifact.latest
    const s = artifact.snapshot
    if (!can(actor, 'artifact.metadata', resourceOf(s, latest)))
      throw new DomainError('forbidden', '메타데이터 변경 권한 없음')
    if (ifMatch !== etagOf(s.lock)) throw new DomainError('conflict', '다른 사용자가 먼저 변경함')

    await this.db.transaction(async () => {
      const db = this.db.client
      const [currentTerms, currentTags] = await Promise.all([
        db.artifactTerm.findMany({
          where: { artifactId: s.id },
          include: { term: { select: { code: true } } },
        }),
        db.artifactTag.findMany({
          where: { artifactId: s.id },
          include: { tag: { select: { name: true } } },
        }),
      ])
      const terms =
        change.termIds === undefined
          ? null
          : await this.taxonomy.resolveTerms(
              change.termIds,
              currentTerms.map((t) => t.termId),
            )
      const tags =
        change.tags === undefined ? null : await this.taxonomy.upsertTags(change.tags, actor.userId)

      const bumped = await db.artifact.updateMany({
        where: { id: s.id, version: s.lock },
        data: { version: { increment: 1 } },
      })
      if (bumped.count === 0) throw new DomainError('conflict', '다른 사용자가 먼저 변경함')
      if (terms) {
        await db.artifactTerm.deleteMany({ where: { artifactId: s.id } })
        await db.artifactTerm.createMany({ data: terms.map((t) => ({ artifactId: s.id, termId: t.id })) })
      }
      if (tags) {
        await db.artifactTag.deleteMany({ where: { artifactId: s.id } })
        await db.artifactTag.createMany({ data: tags.map((t) => ({ artifactId: s.id, tagId: t.id })) })
      }
      if (change.projectCode !== undefined) await this.projects.assign(actor, code, change.projectCode)
      if (!terms && !tags) return
      const before = {
        ...(terms ? { terms: currentTerms.map((t) => t.term.code).sort() } : {}),
        ...(tags ? { tags: currentTags.map((t) => t.tag.name).sort() } : {}),
      }
      const after = {
        ...(terms ? { terms: terms.map((t) => t.code).sort() } : {}),
        ...(tags ? { tags: tags.map((t) => t.name).sort() } : {}),
      }
      await this.audit.record({
        action: 'artifact.metadata_changed',
        targetType: 'artifact',
        targetId: code,
        before,
        after,
      })
    })
  }
}
