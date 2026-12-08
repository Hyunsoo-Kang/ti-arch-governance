import { Database } from '../../../shared/prisma/transaction.js'
import { Inject, Injectable } from '@nestjs/common'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { BaselineConformance } from '../../baselines/index.js'
import { pendingPreviousGates } from '../domain/gate-order.js'
import { reviewReadiness } from '../domain/readiness.js'
import { parseBody } from '../domain/rev-body.js'
import { Citations } from './citations.js'
import { GATE_REPOSITORY, type GateRepository } from './gate.repository.js'
import { REVIEW_STORE, type ReviewStore } from './review.store.js'
import { ReviewWriter } from './review-writer.js'

type VersionLike = { id: string; body: unknown }

/** 사전 검사(FR-012~FR-015, FR-019a): 막는 문제·경고·기준선 어긋남(지적사항 후보) */
@Injectable()
export class ReviewReadiness {
  constructor(
    @Inject(ReviewWriter) private readonly writer: ReviewWriter,
    @Inject(GATE_REPOSITORY) private readonly gates: GateRepository,
    @Inject(REVIEW_STORE) private readonly store: ReviewStore,
    @Inject(Citations) private readonly citations: Citations,
    @Inject(BaselineConformance) private readonly conformance: BaselineConformance,
    @Inject(Database) private readonly db: Database,
  ) {}

  async of(artifactId: string, version: VersionLike) {
    const body = parseBody(version.body)
    const checklist = await this.gates.checklist(body.templates.checklistVersionId)
    const review = await this.store.review(artifactId)
    if (!checklist || !review) throw new DomainError('not-found', '리뷰 없음')
    const grounds = await this.citations.views(await this.writer.groundsOf(version.id))
    const pending = pendingPreviousGates(
      await this.gates.gates(),
      review.gateId,
      await this.store.passedGates(review.cycleId),
    )
    const { problems, warnings } = reviewReadiness({
      body,
      items: checklist.items,
      groundsCount: grounds.length,
      retiredGrounds: grounds.filter((g) => g.retired).map((g) => g.label),
      pendingGates: pending.map((g) => g.name),
    })
    // 시스템 고객사(053)의 기준선도 함께 대조한다
    const system = await this.db.client.system.findUnique({
      where: { id: review.systemId },
      select: { clientId: true },
    })
    const clientIds = system?.clientId ? [system.clientId] : []
    return {
      problems,
      warnings,
      conflicts: await this.conflicts(body.division, clientIds, body.technologyIds),
    }
  }

  /** 기준선과 어긋나는 사용 기술(004 규칙 재사용). 리뷰는 막지 않고 지적사항 후보로 쓴다(R9) */
  async conflicts(
    division: Parameters<BaselineConformance['check']>[0]['divisionCodes'][number],
    clientIds: readonly string[],
    technologyIds: readonly string[],
  ) {
    const found = await this.conformance.check({ divisionCodes: [division], clientIds, technologyIds })
    return found.map((c) => ({
      technologyId: c.technologyId,
      citation: c.citation,
      level: c.level,
      versionLabel: c.versionLabel,
      baseline: c.baseline,
    }))
  }

  /** 근거 중 대체·폐기된 것(FR-019a). 결재 요청·단계 승인마다 막는다 */
  async requireCurrentGrounds(versionId: string): Promise<void> {
    const retired = (await this.citations.views(await this.writer.groundsOf(versionId))).filter(
      (g) => g.retired,
    )
    if (retired.length > 0)
      throw new DomainError(
        'grounds-retired',
        `대체·폐기된 근거: ${retired.map((g) => g.label).join(', ')}`,
        {
          data: { citations: retired.map((g) => g.label) },
        },
      )
  }
}
