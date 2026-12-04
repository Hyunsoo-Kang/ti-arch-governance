import { webLinks } from '@tig/rules'
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common'
import type { ArchitectArea, Subject } from '../../../shared/authz/index.js'
import { ReviewProfiles, ReviewWorkflow } from '../../reviews/index.js'
import { firstRank } from '../domain/catalog-rank.js'
import { canEditPrinciple } from '../domain/principle-access.js'
import {
  parseAnyBody,
  parseScope,
  PRINCIPLE_SCHEMA,
  requireComplete,
  requireCompleteV2,
  scopeDivisions,
} from '../domain/principle-body.js'
import { PRINCIPLE_REPOSITORY, type PrincipleRepository } from './principle.repository.js'
import { PrincipleWriter } from './principle-writer.js'

export const PRINCIPLE_REVIEW = 'principle_review'
export const PRINCIPLE_DEPRECATION_REVIEW = 'principle_deprecation_review'
export const PRINCIPLE_REJECTED = 'principle_rejected'
export const PRINCIPLE_REVIEWER_NEEDED = 'principle_reviewer_needed'
export const PRINCIPLE_APPROVED = 'principle_approved'

type DecideInput = Parameters<ReviewWorkflow['decide']>[4]
type DeprecationInput = Parameters<ReviewWorkflow['requestDeprecation']>[3]

/** 원칙 검토. 규칙은 공통 검토 워크플로(ADR-0020)에 있고, 여기서는 원칙 프로필을 등록하고 위임한다. */
@Injectable()
export class PrincipleReview implements OnModuleInit {
  constructor(
    @Inject(ReviewWorkflow) private readonly workflow: ReviewWorkflow,
    @Inject(ReviewProfiles) private readonly profiles: ReviewProfiles,
    @Inject(PrincipleWriter) private readonly writer: PrincipleWriter,
    @Inject(PRINCIPLE_REPOSITORY) private readonly principles: PrincipleRepository,
  ) {}

  onModuleInit(): void {
    this.profiles.register({
      type: 'PRN',
      noun: '원칙',
      auditPrefix: 'principle',
      kinds: {
        review: PRINCIPLE_REVIEW,
        deprecationReview: PRINCIPLE_DEPRECATION_REVIEW,
        rejected: PRINCIPLE_REJECTED,
        reviewerNeeded: PRINCIPLE_REVIEWER_NEEDED,
        approved: PRINCIPLE_APPROVED,
      },
      link: (code) => webLinks.artifact('PRN', code),
      scopeOf: (body) => scopeDivisions(parseScope(body)),
      canEdit: canEditPrinciple,
      checkReady: (version) => {
        // 판마다 필수 구역이 다르다(010 FR-002) — 010 이전 @1 초안은 기존 규칙 그대로
        const parsed = parseAnyBody(version.bodySchema, version.body)
        if (parsed.schema === PRINCIPLE_SCHEMA) requireCompleteV2(version.title, parsed.body)
        else requireComplete(version.title, parsed.body)
        return Promise.resolve()
      },
      afterApproved: async (actor, code, artifactId, area) => {
        await this.writer.syncDivisions(actor, code)
        await this.assignRank(artifactId, area)
      },
      afterDeprecated: async (artifactId, replacementArtifactId) => {
        await this.principles.setReplacement(artifactId, replacementArtifactId)
        await this.principles.setCatalogRank(artifactId, null)
      },
    })
  }

  candidates(actor: Subject, code: string, versionNo: number) {
    return this.workflow.candidates('PRN', actor, code, versionNo)
  }

  request(
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    reviewerIds: readonly string[],
  ) {
    return this.workflow.request('PRN', actor, code, versionNo, ifMatch, reviewerIds)
  }

  requestDeprecation(actor: Subject, code: string, input: DeprecationInput) {
    return this.workflow.requestDeprecation('PRN', actor, code, input)
  }

  withdraw(actor: Subject, code: string, versionNo: number) {
    return this.workflow.withdraw('PRN', actor, code, versionNo)
  }

  addReviewers(actor: Subject, code: string, versionNo: number, userIds: readonly string[]) {
    return this.workflow.addReviewers('PRN', actor, code, versionNo, userIds)
  }

  removeReviewer(actor: Subject, code: string, versionNo: number, userId: string) {
    return this.workflow.removeReviewer('PRN', actor, code, versionNo, userId)
  }

  decide(actor: Subject, code: string, versionNo: number, input: DecideInput) {
    return this.workflow.decide('PRN', actor, code, versionNo, input)
  }

  private async assignRank(artifactId: string, area: ArchitectArea): Promise<void> {
    const principle = await this.principles.principle(artifactId)
    if (principle && principle.catalogRank === null)
      await this.principles.setCatalogRank(artifactId, firstRank(await this.principles.maxRank(area)))
  }
}
