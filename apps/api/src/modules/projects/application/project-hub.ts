import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { kstToday } from '../../../shared/time/date.js'
import { type ProjectPhase, ProjectService } from '../../taxonomy/index.js'
import type { HealthLevel } from '../domain/health.js'
import type { PortfolioSort } from '../domain/hub-codes.js'
import { sliceOf, summaryOf } from './hub-slice.js'
import { ProjectHubReader } from './hub-reader.js'
import {
  matchesPortfolio,
  portfolioComparator,
  portfolioFacets,
  type ProjectListItemView,
} from './portfolio.js'
import { overviewOf } from './project-overview.js'
import { AdviceFollowUpQuery } from '../../advisor/index.js'

export interface PortfolioInput {
  q?: string
  divisionCode?: string
  clientId?: string
  status?: 'active' | 'closed'
  phase?: ProjectPhase
  health?: HealthLevel
  sort?: PortfolioSort
  page: number
  limit: number
}

/**
 * 프로젝트 허브(spec FR-003~FR-007): 목록 요약과 상세 개요. 자료는 `ProjectHubReader`가 열람 규칙을 적용해 모은 것만 쓴다.
 */
@Injectable()
export class ProjectHub {
  constructor(
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(ProjectHubReader) private readonly reader: ProjectHubReader,
    @Inject(AdviceFollowUpQuery) private readonly followUps: AdviceFollowUpQuery,
  ) {}

  async portfolio(actor: Subject, input: PortfolioInput) {
    const projects = await this.projects.matching(actor, {
      ...(input.q ? { q: input.q } : {}),
      ...(input.divisionCode ? { divisionCode: input.divisionCode } : {}),
      ...(input.clientId ? { clientId: input.clientId } : {}),
      ...(input.status ? { status: input.status } : {}),
    })
    const today = kstToday()
    const data = await this.reader.load(actor, projects)
    const all: ProjectListItemView[] = projects.map((project) => ({
      ...project,
      summary: summaryOf(sliceOf(project, data, today), today),
    }))
    const filter = {
      ...(input.phase ? { phase: input.phase } : {}),
      ...(input.health ? { health: input.health } : {}),
    }
    const items = all.filter(matchesPortfolio(filter)).sort(portfolioComparator(input.sort ?? 'health'))
    return {
      items: items.slice((input.page - 1) * input.limit, input.page * input.limit),
      total: items.length,
      page: input.page,
      limit: input.limit,
      facets: portfolioFacets(all, filter),
    }
  }

  async overview(actor: Subject, id: string) {
    const project = await this.projects.get(actor, id)
    const today = kstToday()
    const data = await this.reader.load(actor, [project])
    const slice = sliceOf(project, data, today)
    const followUps = await this.followUps.countsFor(
      actor,
      slice.data.aiRequests.filter((r) => r.kind === 'advice').map((r) => r.id),
    )
    return overviewOf(project, slice, today, followUps)
  }
}
