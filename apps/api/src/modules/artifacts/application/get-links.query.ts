import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { Artifact } from '../domain/artifact.js'
import { formatCitation } from '../domain/artifact-code.js'
import { ARTIFACT_REPOSITORY, type ArtifactRepository } from './artifact.repository.js'
import { ArtifactReader } from './artifact-reader.js'
import type { LinkView } from './artifact-views.js'

@Injectable()
export class GetLinksQuery {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(ARTIFACT_REPOSITORY) private readonly artifacts: ArtifactRepository,
    @Inject(Database) private readonly db: Database,
  ) {}

  async execute(
    actor: Subject,
    code: string,
    versionNo?: number,
  ): Promise<{ upstream: LinkView[]; downstream: LinkView[] }> {
    const { artifact, versions } = await this.reader.visible(actor, code)
    const latest =
      versionNo === undefined
        ? versions[versions.length - 1]
        : versions.find((v) => v.versionNo === versionNo)
    const cache = new Map<string, Artifact | null>()
    const load = async (target: string) => {
      if (!cache.has(target)) cache.set(target, await this.artifacts.load(target))
      return cache.get(target) ?? null
    }

    const refs = latest
      ? await this.db.client.artifactReference.findMany({
          where: { fromVersionId: latest.id },
          include: { to: { select: { code: true } } },
          orderBy: { createdAt: 'asc' },
        })
      : []
    const upstream: LinkView[] = []
    for (const ref of refs) {
      const target = await load(ref.to.code)
      const version = this.reader.peek(actor, target, ref.toVersionNo)
      upstream.push({
        citation: formatCitation(ref.to.code, ref.toVersionNo),
        title: version?.title ?? null,
        relation: ref.relation,
        needsReview: ref.needsReview,
        accessible: version !== null,
        targetStatus: version?.status ?? null,
      })
    }

    const downstream: LinkView[] = []
    const seen = new Set<string>()
    const rows = await this.db.client.artifactReference.findMany({
      where: { toArtifactId: artifact.snapshot.id },
      include: { from: { select: { versionNo: true, artifact: { select: { code: true } } } } },
      orderBy: { createdAt: 'asc' },
    })
    for (const row of rows) {
      const citation = formatCitation(row.from.artifact.code, row.from.versionNo)
      if (seen.has(citation)) continue
      seen.add(citation)
      const source = await load(row.from.artifact.code)
      const version = this.reader.peek(actor, source, row.from.versionNo)
      downstream.push({
        citation,
        title: version?.title ?? null,
        relation: row.relation,
        needsReview: row.needsReview,
        accessible: version !== null,
        targetStatus: version?.status ?? null,
      })
    }
    return { upstream, downstream }
  }
}
