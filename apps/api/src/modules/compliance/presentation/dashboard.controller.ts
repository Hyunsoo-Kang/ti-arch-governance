import { Controller, Get, Inject, Param, ParseUUIDPipe } from '@nestjs/common'
import { ApiOkResponse, ApiParam, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidQuery } from '../../../shared/http/valid-body.js'
import { ComplianceDashboard } from '../application/dashboard.js'
import {
  CampaignSummaryDto,
  DashboardDto,
  DashboardQueryDto,
  GroundJudgmentsDto,
  GroundJudgmentsQueryDto,
  SystemComplianceDto,
} from './dto/compliance.dto.js'

/** 현황판·시스템 화면·근거 역조회·회차 요약(US7, FR-043·FR-044·FR-047·FR-050) */
@ApiTags('compliance-dashboard')
@Controller()
export class ComplianceDashboardController {
  constructor(@Inject(ComplianceDashboard) private readonly dashboard: ComplianceDashboard) {}

  @Get('compliance/dashboard')
  @ApiOkResponse({ type: DashboardDto, description: '현황판 — 볼 수 있는 평가만 집계' })
  @ApiProblems(400, 401)
  get(@CurrentSubject() subject: Subject, @ValidQuery(DashboardQueryDto) query: DashboardQueryDto) {
    return this.dashboard.dashboard(subject, {
      ...(query.campaignId ? { campaignId: query.campaignId } : {}),
      ...(query.from ? { from: query.from } : {}),
      ...(query.to ? { to: query.to } : {}),
      ...(query.division ? { division: query.division } : {}),
    })
  }

  @Get('compliance/grounds/:code/judgments')
  @ApiParam({ name: 'code', schema: { type: 'string', pattern: '^(PRN|BSL)-' } })
  @ApiOkResponse({ type: GroundJudgmentsDto, description: '원칙·기준선 항목 역조회' })
  @ApiProblems(400, 401, 404)
  grounds(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidQuery(GroundJudgmentsQueryDto) query: GroundJudgmentsQueryDto,
  ) {
    return this.dashboard.grounds(subject, code, {
      ...(query.itemNo !== undefined ? { itemNo: query.itemNo } : {}),
      ...(query.value ? { value: query.value } : {}),
    })
  }

  @Get('systems/:systemId/compliance')
  @ApiOkResponse({
    type: SystemComplianceDto,
    description: '시스템 컴플라이언스 — 추이·유효 예외·열린 시정 조치',
  })
  @ApiProblems(401, 403, 404)
  system(@CurrentSubject() subject: Subject, @Param('systemId', ParseUUIDPipe) systemId: string) {
    return this.dashboard.system(subject, systemId)
  }

  @Get('compliance/campaigns/:id/summary')
  @ApiOkResponse({ type: CampaignSummaryDto, description: '회차 요약 인쇄 데이터(반출 기록)' })
  @ApiProblems(401, 403, 404)
  summary(@CurrentSubject() subject: Subject, @Param('id', ParseUUIDPipe) id: string) {
    return this.dashboard.campaignSummary(subject, id)
  }
}
