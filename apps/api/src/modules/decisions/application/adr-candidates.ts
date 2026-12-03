import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { formatCitation } from '../../artifacts/index.js'
import { BaselineConformance, type CitableItem } from '../../baselines/index.js'
import { checkSupersedes } from '../domain/supersede.js'
import { AdrCatalog } from './adr-catalog.js'
import { AdrReferences } from './adr-references.js'

const CANDIDATES = 20
const GROUND_KINDS = ['principle', 'baseline'] as const
type GroundKind = (typeof GROUND_KINDS)[number]
const TYPE_OF: Readonly<Record<GroundKind, 'PRN' | 'BSL'>> = { principle: 'PRN', baseline: 'BSL' }

export interface GroundCandidate {
  citation: string
  code: string
  versionNo: number
  name: string
  kind: GroundKind
  items: CitableItem[]
}

/** ADR 초안 편집 화면의 근거·대체 대상 후보 */
@Injectable()
export class AdrCandidates {
  constructor(
    @Inject(AdrCatalog) private readonly catalog: AdrCatalog,
    @Inject(AdrReferences) private readonly references: AdrReferences,
    @Inject(BaselineConformance) private readonly conformance: BaselineConformance,
  ) {}

  /** 근거 후보(FR-006): 볼 수 있는 승인 원칙 버전, 승인 기준선 버전과 그 유효 항목(상속은 실제 보유 기준선 인용) */
  async grounds(
    actor: Subject,
    code: string,
    versionNo: number,
    q: string | undefined,
    kind: GroundKind | undefined,
  ): Promise<GroundCandidate[]> {
    await this.catalog.versionOf(actor, code, versionNo)
    const result: GroundCandidate[] = []
    for (const k of kind ? [kind] : GROUND_KINDS) {
      const approved = await this.catalog.approvedOf(actor, TYPE_OF[k], q)
      for (const { artifact, approved: version } of approved.slice(0, CANDIDATES))
        result.push({
          citation: formatCitation(artifact.snapshot.code, version.versionNo),
          code: artifact.snapshot.code,
          versionNo: version.versionNo,
          name: version.title,
          kind: k,
          items:
            k === 'baseline'
              ? await this.conformance.citableItems(artifact.snapshot.code, version.versionNo)
              : [],
        })
    }
    return result
  }

  /** 대체할 ADR 후보(FR-016): 볼 수 있는 승인·활성 ADR 중 자기·이미 대체됨·순환 제외 */
  async supersedes(actor: Subject, code: string, versionNo: number, q: string | undefined) {
    await this.catalog.versionOf(actor, code, versionNo)
    const approved = await this.catalog.approvedOf(actor, 'ADR', q)
    const rowOf = await this.catalog.rowLookup(approved.map((a) => a.artifact.snapshot.code))
    const chain = await this.references.supersedeChain()
    const allowed = (target: string) => {
      try {
        checkSupersedes(
          code,
          [{ code: target, approved: true, superseded: Boolean(rowOf(target)?.supersededByArtifactId) }],
          (c) => chain.get(c) ?? [],
        )
        return true
      } catch {
        return false
      }
    }
    return approved
      .filter(({ artifact }) => allowed(artifact.snapshot.code))
      .slice(0, CANDIDATES)
      .map(({ artifact, approved: version }) => ({
        code: artifact.snapshot.code,
        versionNo: version.versionNo,
        title: version.title,
        citation: formatCitation(artifact.snapshot.code, version.versionNo),
      }))
  }
}
