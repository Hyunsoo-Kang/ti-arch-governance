import { Inject, Injectable } from '@nestjs/common'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ArtifactReader } from '../../artifacts/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import { type GroundRef, groundText } from '../domain/templates.js'

export interface GroundView extends GroundRef {
  label: string
  title: string | null
  latestVersionNo: number | null
  retired: boolean
}

function invalid(field: string, message: string): DomainError {
  return new DomainError('validation', message, { errors: [{ field, message }] })
}

/** `BSL-TA-0003@v2 #7` → GroundRef */
export function parseGroundCitation(citation: string): GroundRef | null {
  const match = /^((?:PRN|BSL)(?:-(?:AA|TA|DA))?-\d{4,})@v(\d+)(?: #(\d+))?$/.exec(citation)
  if (!match?.[1] || !match[2]) return null
  return {
    code: match[1],
    versionNo: Number(match[2]),
    ...(match[3] ? { itemNo: Number(match[3]) } : {}),
  }
}

/**
 * 원칙·기준선 근거 인용 검증·표시(평가표 항목, 평가 근거). 새 인용은 현재 승인된 활성 버전만,
 * 기준선 항목은 그 버전의 자기 항목만(헌장: 폐기·대체된 산출물은 새로 참조할 수 없음).
 */
@Injectable()
export class Grounds {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(BaselineConformance) private readonly conformance: BaselineConformance,
  ) {}

  /** 새로 넣는 근거를 확인한다. keep에 든 근거(이전 버전에 이미 있던 것)는 다시 확인하지 않는다 */
  async check(
    field: string,
    grounds: readonly GroundRef[],
    keep: readonly GroundRef[] = [],
  ): Promise<GroundRef[]> {
    const kept = new Set(keep.map(groundText))
    const unique = new Map(grounds.map((g) => [groundText(g), g]))
    for (const [text, g] of unique) {
      if (kept.has(text)) continue
      const target = await this.reader.unchecked(g.code).catch(() => null)
      const approved = target?.artifact.approved
      if (!target || target.artifact.snapshot.lifecycle !== 'active' || approved?.versionNo !== g.versionNo)
        throw new DomainError('grounds-retired', `${text}은 현재 승인된 버전이 아닙니다`, {
          errors: [{ field, message: `${text}은 현재 승인된 버전이 아닙니다` }],
          data: { citations: [text] },
        })
      if (g.itemNo !== undefined && !(await this.conformance.hasOwnItem(g.code, g.versionNo, g.itemNo)))
        throw invalid(field, `${text}: 그 기준선 버전에 없는 항목입니다(상속 항목은 기반 기준선으로 인용)`)
    }
    return [...unique.values()]
  }

  /** 화면 표시용: 제목·최신 버전·대체/폐기 여부 */
  async views(grounds: readonly GroundRef[]): Promise<GroundView[]> {
    const cache = new Map<string, Awaited<ReturnType<ArtifactReader['unchecked']>> | null>()
    const load = async (code: string) => {
      if (!cache.has(code)) cache.set(code, await this.reader.unchecked(code).catch(() => null))
      return cache.get(code) ?? null
    }
    return Promise.all(
      grounds.map(async (g) => {
        const target = await load(g.code)
        const version = target?.versions.find((v) => v.versionNo === g.versionNo)
        return {
          ...g,
          label: groundText(g),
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
}
