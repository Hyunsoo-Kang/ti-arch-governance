import { Inject, Injectable } from '@nestjs/common'
import { ListArtifactsQuery, SearchApprovedQuery } from '../../artifacts/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import { AssessmentDigests } from '../../compliance/index.js'
import { ReviewDigests } from '../../gate-reviews/index.js'
import { ProjectService, SystemService, TechnologyService } from '../../taxonomy/index.js'
import { adviceSubmission } from '../domain/advice.js'
import { findingsSubmission } from '../domain/findings.js'
import { DivisionDirectory } from '../infrastructure/division-directory.js'
import { ArtifactDigests } from './artifact-digest.js'
import type { AgentTool } from './ports.js'
import { checkTechnologies, getArtifact, getProject, getSystem } from './tools/research-tools.js'
import { searchArtifacts } from './tools/search-artifacts.js'
import { RequestQueries } from './request.queries.js'
import { getAdvice } from './tools/advice-tool.js'
import { findProjects, listDivisions, proposeScopeInput } from './tools/scope-tools.js'
import { bind, submitTool, type ToolCallRecord, type ToolContext } from './tools/tool-kit.js'
import { SUBMIT_TOOLS } from './tools/tool-names.js'

type RecordCall = (call: ToolCallRecord) => Promise<void>

/** 단계별 도구 묶음(contracts/agent-tools.md) */
@Injectable()
export class AdvisorTools {
  constructor(
    @Inject(DivisionDirectory) private readonly divisions: DivisionDirectory,
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(SystemService) private readonly systems: SystemService,
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(BaselineConformance) private readonly baselines: BaselineConformance,
    @Inject(ListArtifactsQuery) private readonly list: ListArtifactsQuery,
    @Inject(SearchApprovedQuery) private readonly approved: SearchApprovedQuery,
    @Inject(ReviewDigests) private readonly reviews: ReviewDigests,
    @Inject(AssessmentDigests) private readonly assessments: AssessmentDigests,
    @Inject(ArtifactDigests) private readonly digests: ArtifactDigests,
    @Inject(RequestQueries) private readonly requests: RequestQueries,
  ) {}

  scoping(ctx: ToolContext, record: RecordCall): AgentTool[] {
    return [
      bind(listDivisions(this.divisions, this.projects), ctx, record),
      bind(findProjects(this.projects), ctx, record),
      submitTool(SUBMIT_TOOLS.scope, '추정한 부문·프로젝트를 낸다(마지막에 한 번)', proposeScopeInput),
    ] as AgentTool[]
  }

  /** 조사 도구(제출 도구 제외) */
  research(ctx: ToolContext, record: RecordCall): AgentTool[] {
    const { list, approved, reviews, assessments, technologies, systems } = this
    return [
      bind(searchArtifacts({ list, approved, reviews, assessments, technologies, systems }), ctx, record),
      bind(getArtifact(this.digests), ctx, record),
      bind(getProject({ projects: this.projects, list, reviews }), ctx, record),
      bind(getSystem({ systems, reviews, assessments }), ctx, record),
      bind(checkTechnologies({ technologies, baselines: this.baselines }), ctx, record),
    ] as AgentTool[]
  }

  /** 채팅 도구: 조사 도구 + 보고 있는 AI 권고 읽기(047) */
  chat(ctx: ToolContext, record: RecordCall): AgentTool[] {
    return [...this.research(ctx, record), bind(getAdvice(this.requests), ctx, record) as AgentTool]
  }

  submitFindings(): AgentTool {
    return submitTool(
      SUBMIT_TOOLS.findings,
      '초안 점검 지적을 낸다(마지막에 한 번)',
      findingsSubmission,
    ) as AgentTool
  }

  submitAdvice(): AgentTool {
    return submitTool(
      SUBMIT_TOOLS.advice,
      '권고를 낸다(마지막에 한 번). 모든 주장에 도구 결과의 인용을 붙인다',
      adviceSubmission,
    ) as AgentTool
  }
}
