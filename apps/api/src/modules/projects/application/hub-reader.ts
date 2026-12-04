import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { ArtifactSummaries } from '../../artifacts/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import { AdrFacts } from '../../decisions/index.js'
import type { ProjectView } from '../../taxonomy/index.js'
import { loadHubAdrs } from './hub/hub-adrs.query.js'
import { loadHubAiRequests } from './hub/hub-ai-requests.query.js'
import { loadHubAssessments } from './hub/hub-assessments.query.js'
import type { HubData } from './hub/hub-data.js'
import { loadHubGates } from './hub/hub-gates.query.js'
import { loadHubReviews } from './hub/hub-reviews.query.js'
import { loadHubTechnologies } from './hub/hub-technologies.query.js'

/**
 * 프로젝트 허브가 읽는 자료(spec FR-003). 각 영역의 열람 규칙을 그대로 적용한다:
 * ADR은 커널 열람 규칙, 리뷰·평가는 전체(full)·진행만(progress, 그 부문에서 영업 역할만)·안 보임으로 나눈다.
 */
@Injectable()
export class ProjectHubReader {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(BaselineConformance) private readonly baselines: BaselineConformance,
    @Inject(ArtifactSummaries) private readonly summaries: ArtifactSummaries,
    @Inject(AdrFacts) private readonly adrFacts: AdrFacts,
  ) {}

  async load(actor: Subject, projects: readonly ProjectView[]): Promise<HubData> {
    const projectIds = projects.map((p) => p.id)
    const systemIds = [...new Set(projects.flatMap((p) => p.systems.map((s) => s.id)))]
    const [gates, adrs, reviews, assessments, aiRequests] = await Promise.all([
      loadHubGates(this.db, projectIds),
      loadHubAdrs(this.summaries, this.adrFacts, actor, projectIds),
      loadHubReviews(this.db, actor, projectIds),
      loadHubAssessments(this.db, actor, systemIds),
      loadHubAiRequests(this.db, actor, projectIds),
    ])
    const technologies = await loadHubTechnologies(this.db, this.baselines, projects, adrs)
    return { gates, adrs, reviews, assessments, aiRequests, technologies }
  }
}
