import { Inject, Injectable } from '@nestjs/common'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ArtifactReader, formatCitation } from '../../artifacts/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import type { GroundRef } from '../domain/templates.js'

export interface CitationView extends GroundRef {
  label: string
  title: string | null
  latestVersionNo: number | null
  retired: boolean
}

export const citationText = (g: GroundRef): string =>
  `${formatCitation(g.code, g.versionNo)}${g.itemNo ? ` #${g.itemNo}` : ''}`

/**
 * 인용 검증·표시(템플릿 항목·지적사항 근거). 커널 참조가 아닌 jsonb 인용에 쓴다(research R4·R7).
 * 새 인용은 현재 승인된 활성 버전만(헌장: 폐기·대체된 산출물은 새로 참조할 수 없음), 기준선 항목은 그 버전의 자기 항목만.
 */
@Injectable()
export class Citations {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(BaselineConformance) private readonly conformance: BaselineConformance,
  ) {}

  /** 새로 넣는 인용을 확인한다. keep에 든 인용(이전 버전에 이미 있던 것)은 다시 확인하지 않는다 */
  async check(
    field: string,
    grounds: readonly GroundRef[],
    keep: readonly GroundRef[] = [],
  ): Promise<GroundRef[]> {
    const kept = new Set(keep.map(citationText))
    const unique = new Map(grounds.map((g) => [citationText(g), g]))
    for (const [text, g] of unique) {
      if (kept.has(text)) continue
      if (g.itemNo !== undefined && !g.code.startsWith('BSL-'))
        throw invalid(field, `${text}: 항목 번호는 기준선에만 붙일 수 있습니다`)
      const target = await this.reader.unchecked(g.code).catch(() => null)
      const approved = target?.artifact.approved
      if (!target || target.artifact.snapshot.lifecycle !== 'active' || approved?.versionNo !== g.versionNo)
        throw invalid(field, `${text}은 현재 승인된 버전이 아닙니다`)
      if (g.itemNo !== undefined && !(await this.conformance.hasOwnItem(g.code, g.versionNo, g.itemNo)))
        throw invalid(field, `${text}: 그 기준선 버전에 없는 항목입니다(상속 항목은 기반 기준선으로 인용)`)
    }
    return [...unique.values()]
  }

  /** 화면 표시용: 제목·최신 버전·대체/폐기 여부 */
  async views(grounds: readonly GroundRef[]): Promise<CitationView[]> {
    return Promise.all(
      grounds.map(async (g) => {
        const target = await this.reader.unchecked(g.code).catch(() => null)
        const version = target?.versions.find((v) => v.versionNo === g.versionNo)
        return {
          ...g,
          label: citationText(g),
          title: version?.title ?? null,
          latestVersionNo: target?.artifact.approved?.versionNo ?? null,
          retired:
            !target ||
            target.artifact.snapshot.lifecycle !== 'active' ||
            target.artifact.approved?.versionNo !== g.versionNo,
        }
      }),
    )
  }

  /**
   * 재검토 이유(ADR needsReviewCauses와 같은 말투): 인용한 근거 중 폐기·대체되었거나 새 승인 버전이 있는 것. 코드당 한 번
   */
  async causes(grounds: readonly GroundRef[]): Promise<string[]> {
    const seen = new Set<string>()
    const result: string[] = []
    for (const g of grounds) {
      if (seen.has(g.code)) continue
      const target = await this.reader.unchecked(g.code).catch(() => null)
      const pinned = target?.versions.find((v) => v.versionNo === g.versionNo)
      const latest = target?.artifact.approved?.versionNo ?? null
      const deprecated =
        !target || target.artifact.snapshot.lifecycle === 'deprecated' || pinned?.status === 'deprecated'
      const newer = latest !== null && latest > g.versionNo
      if (!deprecated && !newer && pinned?.status !== 'superseded') continue
      seen.add(g.code)
      const kind = groundKind(g.code)
      result.push(
        deprecated
          ? `${kind} ${g.code}이 폐기됨`
          : newer
            ? `${kind} ${g.code}이 v${latest}로 개정됨`
            : `${kind} ${g.code}이 대체됨`,
      )
    }
    return result
  }
}

const groundKind = (code: string): string =>
  code.startsWith('PRN-') ? '근거 원칙' : code.startsWith('BSL-') ? '근거 기준선' : '근거 ADR'

function invalid(field: string, message: string): DomainError {
  return new DomainError('validation', message, { errors: [{ field, message }] })
}
