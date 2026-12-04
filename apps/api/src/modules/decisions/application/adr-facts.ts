import { Inject, Injectable } from '@nestjs/common'
import { isSuperseded } from '../domain/supersede.js'
import { ADR_REPOSITORY, type AdrRepository } from './adr.repository.js'

/**
 * 다른 모듈(프로젝트 허브 등)이 ADR 영역 사실을 읽는 공개 창구. adr·adr_technology 테이블은 이 모듈 것이므로
 * 바깥에서는 표를 직접 읽지 않고 여기서 평범한 값으로 받는다.
 */
@Injectable()
export class AdrFacts {
  constructor(@Inject(ADR_REPOSITORY) private readonly adrs: AdrRepository) {}

  /** 다른 ADR로 대체된 ADR의 산출물 id(isSuperseded 한 규칙) */
  async supersededIds(artifactIds: readonly string[]): Promise<Set<string>> {
    const rows = await this.adrs.adrs(artifactIds)
    return new Set([...rows.values()].filter((r) => isSuperseded(r)).map((r) => r.artifactId))
  }

  /** 버전 id → 그 버전이 고른 관련 기술 id */
  async technologyIds(versionIds: readonly string[]): Promise<Map<string, string[]>> {
    const rows = await this.adrs.technologies(versionIds)
    const result = new Map<string, string[]>()
    for (const r of rows) result.set(r.versionId, [...(result.get(r.versionId) ?? []), r.technologyId])
    return result
  }
}
