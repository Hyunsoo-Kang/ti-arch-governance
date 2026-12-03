import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { ArtifactKernel, formatCitation } from '../../artifacts/index.js'
import type { CmpBody } from '../domain/cmp-body.js'
import { type GroundRef, groundText, type TemplateItem } from '../domain/templates.js'
import { AssessmentRepository } from '../infrastructure/prisma-assessment.repository.js'
import { Grounds } from './grounds.js'
import { parseGroundCitation } from '../domain/templates.js'

export interface VersionTarget {
  code: string
  versionNo: number
  versionId: string
}

/** 평가표 항목 근거 + 기준선 대조 인용 → 근거 목록 */
export function groundsOfBody(templateItems: readonly TemplateItem[], body: CmpBody): GroundRef[] {
  const result = new Map<string, GroundRef>()
  for (const item of templateItems) for (const g of item.grounds) result.set(groundText(g), g)
  for (const b of body.baselineItems) {
    const g = parseGroundCitation(b.citation)
    if (g) result.set(groundText(g), g)
  }
  return [...result.values()]
}

/** 근거 목록을 커널 grounds 참조와 compliance_ground_item에 맞춘다(C6) */
@Injectable()
export class AssessmentGrounds {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(Grounds) private readonly grounds: Grounds,
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
    @Inject(Database) private readonly db: Database,
  ) {}

  async sync(
    actor: Subject,
    target: VersionTarget,
    templateItems: readonly TemplateItem[],
    body: CmpBody,
    currentOnly = true,
  ): Promise<void> {
    let grounds = groundsOfBody(templateItems, body)
    if (currentOnly) grounds = (await this.grounds.views(grounds)).filter((g) => !g.retired)
    const versions = [...new Set(grounds.map((g) => formatCitation(g.code, g.versionNo)))]
    await this.kernel.setReferences(
      actor,
      { code: target.code, versionNo: target.versionNo },
      'grounds',
      versions,
    )
    const referenceIdOf = await this.groundReferenceIds(target.versionId)
    await this.store.replaceGroundItems(
      target.versionId,
      grounds.flatMap((g) => {
        const referenceId = referenceIdOf.get(formatCitation(g.code, g.versionNo))
        return g.itemNo !== undefined && referenceId ? [{ referenceId, itemNo: g.itemNo }] : []
      }),
    )
  }

  private async groundReferenceIds(versionId: string): Promise<Map<string, string>> {
    const refs = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: versionId, relation: 'grounds' },
      select: { id: true, toVersionNo: true, to: { select: { code: true } } },
    })
    return new Map(refs.map((r) => [formatCitation(r.to.code, r.toVersionNo), r.id]))
  }
}
