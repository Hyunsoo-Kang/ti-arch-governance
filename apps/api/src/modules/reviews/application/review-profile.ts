import { Injectable } from '@nestjs/common'
import type { ArchitectArea, ArtifactType, DivisionCode, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import type { ReviewerRequirement } from '../domain/reviewer-requirements.js'
import type { ApprovalStage } from '../domain/stages.js'

export interface ReviewKinds {
  review: string
  deprecationReview: string
  rejected: string
  reviewerNeeded: string
  approved: string
  /** 단계 방식: 다음 단계 결재자에게 차례가 왔을 때(없으면 review) */
  stageTurn?: string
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
    version: { id: string; title: string; body: unknown; bodySchema: string; versionNo: number },
    code: string,
  ): Promise<void>
  /**
   * 전원 승인되어 커널 승인 전이가 끝난 뒤. extra는 단계 방식 마지막 결정의 영역 입력(리뷰 결과).
   * 단계 방식 영역(REV)은 커널 영역이 없어 area가 비어 있을 수 있다.
   */
  afterApproved(
    actor: Subject,
    code: string,
    artifactId: string,
    area: ArchitectArea,
    extra?: unknown,
  ): Promise<void>
  /** 폐기 승인(또는 미승인 초안 즉시 폐기) 뒤 */
  afterDeprecated(artifactId: string, replacementArtifactId: string | null): Promise<void>
  /** 전원 승인 직후, 커널 승인 전이 직전의 마지막 확인(예: 기준선 재검사). 실패하면 DomainError를 던진다 */
  beforeApproved?(
    version: { id: string; title: string; body: unknown; bodySchema: string; versionNo: number },
    code: string,
  ): Promise<void>
  /**
   * 커널이 영역을 갖지 않는 유형(ADR)의 검토 영역. 없으면 커널 산출물의 영역을 쓴다.
   */
  areaOf?(artifactId: string): Promise<ArchitectArea>
  /**
   * 단계(순차) 결재(ADR-0022). 정의하면 요청은 단계별 결재자 1명씩을 받고, 현재 단계 결재자만 결정한다.
   * divisions는 단계 결재자의 부문 요건(예: 시스템 소속 부문)이다.
   */
  approvalStages?(
    version: { id: string; title: string; body: unknown; bodySchema: string; versionNo: number },
    code: string,
  ): Promise<{ stages: ApprovalStage[]; divisions: DivisionCode[] }>
  /** 단계 방식 마지막 단계 승인 직전에 영역 입력(extra)을 검증한다. 실패하면 DomainError */
  checkFinal?(
    version: { id: string; title: string; body: unknown; bodySchema: string; versionNo: number },
    code: string,
    extra: unknown,
  ): Promise<void>
  /**
   * 검토자 구성에 더하는 요건(ADR-0021). 검토 요청·검토자 제외·승인 직전에 확인한다.
   */
  reviewerRequirements?(
    version: { id: string; title: string; body: unknown; bodySchema: string; versionNo: number },
    code: string,
  ): Promise<ReviewerRequirement[]>
  /**
   * 승인 확정 상태(006 C10). 없으면 approved. 예외 승인 항목이 있는 평가는 waived(커널 승인 효력 상태)다.
   * 승인 전이·감사·알림 문구가 이 값을 쓴다.
   */
  approvedStatus?(
    version: { id: string; title: string; body: unknown; bodySchema: string; versionNo: number },
    code: string,
  ): Promise<'approved' | 'waived'>
  /**
   * 요청자·편집자와 함께 결재자 후보에서 빼는 사용자(006 FR-028: 자가 점검 담당).
   * 후보 계산·요청 검증·결재자 재지정이 이 사용자를 뺀다.
   */
  excludedReviewers?(
    version: { id: string; title: string; body: unknown; bodySchema: string; versionNo: number },
    code: string,
  ): Promise<string[]>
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
