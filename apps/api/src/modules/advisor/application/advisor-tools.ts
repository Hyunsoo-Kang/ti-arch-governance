import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import { ListArtifactsQuery } from '../../artifacts/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import { AssessmentDigests } from '../../compliance/index.js'
import { ReviewDigests } from '../../gate-reviews/index.js'
import { ProjectService, SystemService, TechnologyService } from '../../taxonomy/index.js'
import { adviceSubmission } from '../domain/advice.js'
import { findingsSubmission } from '../domain/findings.js'
import { ArtifactDigests } from './artifact-digest.js'
import type { AgentTool } from './ports.js'
import {
  checkTechnologies,
  getArtifact,
  getProject,
  getSystem,
  searchArtifacts,
} from './tools/research-tools.js'
import { findProjects, listDivisions, proposeScopeInput } from './tools/scope-tools.js'
import { bind, submitTool, type ToolCallRecord, type ToolContext } from './tools/tool-kit.js'

type Record_ = (call: ToolCallRecord) => Promise<void>

/** 단계별 도구 묶음(contracts/agent-tools.md) */
@Injectable()
export class AdvisorTools {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(SystemService) private readonly systems: SystemService,
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(BaselineConformance) private readonly baselines: BaselineConformance,
    @Inject(ListArtifactsQuery) private readonly list: ListArtifactsQuery,
    @Inject(ReviewDigests) private readonly reviews: ReviewDigests,
    @Inject(AssessmentDigests) private readonly assessments: AssessmentDigests,
    @Inject(ArtifactDigests) private readonly digests: ArtifactDigests,
  ) {}

  scoping(ctx: ToolContext, record: Record_): AgentTool[] {
    return [
      bind(listDivisions(this.db, this.projects), ctx, record),
      bind(findProjects(this.projects), ctx, record),
      submitTool('propose_scope', '추정한 부문·프로젝트를 낸다(마지막에 한 번)', proposeScopeInput),
    ] as AgentTool[]
  }

  /** 조사 도구(제출 도구 제외) */
  research(ctx: ToolContext, record: Record_): AgentTool[] {
    return [
      bind(
        searchArtifacts({ list: this.list, reviews: this.reviews, assessments: this.assessments }),
        ctx,
        record,
      ),
      bind(getArtifact(this.digests), ctx, record),
      bind(getProject({ projects: this.projects, list: this.list, reviews: this.reviews }), ctx, record),
      bind(
        getSystem({ systems: this.systems, reviews: this.reviews, assessments: this.assessments }),
        ctx,
        record,
      ),
      bind(checkTechnologies({ technologies: this.technologies, baselines: this.baselines }), ctx, record),
    ] as AgentTool[]
  }

  submitFindings(): AgentTool {
    return submitTool(
      'submit_findings',
      '초안 점검 지적을 낸다(마지막에 한 번)',
      findingsSubmission,
    ) as AgentTool
  }

  submitAdvice(): AgentTool {
    return submitTool(
      'submit_advice',
      '권고를 낸다(마지막에 한 번). 모든 주장에 도구 결과의 인용을 붙인다',
      adviceSubmission,
    ) as AgentTool
  }
}
