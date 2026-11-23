import { Injectable } from '@nestjs/common'
import type { ArchitectArea, ArtifactType, DivisionCode, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import type { ReviewerRequirement } from '../domain/reviewer-requirements.js'

export interface ReviewKinds {
  review: string
  deprecationReview: string
  rejected: string
  reviewerNeeded: string
  approved: string
}

/** 영역 모듈이 공통 검토 워크플로에 끼우는 차이점(ADR-0020). */
export interface ReviewProfile {
  type: ArtifactType
  /** 화면·할 일 문구에 쓰는 이름. 받침이 있는 낱말이어야 한다(원칙, 기준선) */
  noun: string
  /** 감사 행위 접두어(principle, baseline) */
  auditPrefix: string
  kinds: ReviewKinds
  link(code: string): string
  scopeOf(body: unknown): DivisionCode[]
  canEdit(actor: Subject, area: ArchitectArea, divisionCodes: readonly DivisionCode[]): boolean
  /** 검토 요청 전 검사. 실패하면 DomainError를 던진다 */
  checkReady(
    version: { id: string; title: string; body: unknown; versionNo: number },
    code: string,
  ): Promise<void>
  /** 전원 승인되어 커널 승인 전이가 끝난 뒤 */
  afterApproved(actor: Subject, code: string, artifactId: string, area: ArchitectArea): Promise<void>
  /** 폐기 승인(또는 미승인 초안 즉시 폐기) 뒤 */
  afterDeprecated(artifactId: string, replacementArtifactId: string | null): Promise<void>
  /** 전원 승인 직후, 커널 승인 전이 직전의 마지막 확인(예: 기준선 재검사). 실패하면 DomainError를 던진다 */
  beforeApproved?(
    version: { id: string; title: string; body: unknown; versionNo: number },
    code: string,
  ): Promise<void>
  /**
   * 커널이 영역을 갖지 않는 유형(ADR)의 검토 영역. 없으면 커널 산출물의 영역을 쓴다.
   */
  areaOf?(artifactId: string): Promise<ArchitectArea>
  /**
   * 검토자 구성에 더하는 요건(ADR-0021). 검토 요청·검토자 제외·승인 직전에 확인한다.
   */
  reviewerRequirements?(
    version: { id: string; title: string; body: unknown; versionNo: number },
    code: string,
  ): Promise<ReviewerRequirement[]>
}

@Injectable()
export class ReviewProfiles {
  private readonly profiles = new Map<ArtifactType, ReviewProfile>()

  register(profile: ReviewProfile): void {
    this.profiles.set(profile.type, profile)
  }

  get(type: ArtifactType): ReviewProfile {
    const profile = this.profiles.get(type)
    if (!profile) throw new DomainError('not-found', '검토를 지원하지 않는 산출물')
    return profile
  }
}
