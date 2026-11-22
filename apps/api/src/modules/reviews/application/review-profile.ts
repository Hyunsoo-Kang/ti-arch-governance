import { Injectable } from '@nestjs/common'
import type { ArchitectArea, ArtifactType, DivisionCode, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'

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
