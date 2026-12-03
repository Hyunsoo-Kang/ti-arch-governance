import { Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common'
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { GatesService } from '../application/gates.service.js'
import { CreateGateDto, GateDto, ReorderGatesDto, UpdateGateDto } from './dto/gate.dto.js'
import {
  ApprovalLineVersionDto,
  ChecklistVersionDto,
  PublishApprovalLineDto,
  PublishChecklistDto,
  TemplateVersionQueryDto,
} from './dto/template.dto.js'

const iso = <T extends { createdAt: Date }>(row: T) => ({ ...row, createdAt: row.createdAt.toISOString() })

/** 게이트·체크리스트 템플릿·결재선 틀(US7, FR-001~FR-005). 게이트는 삭제하지 않는다 */
@ApiTags('review-gates')
@Controller('review-gates')
export class GatesController {
  constructor(@Inject(GatesService) private readonly gates: GatesService) {}

  @Get()
  @ApiOkResponse({ type: [GateDto], description: '게이트 목록(순서대로)' })
  @ApiProblems(401)
  list() {
    return this.gates.list()
  }

  @Post()
  @ApiCreatedResponse({ type: GateDto, description: '게이트 만들기 (관리자)' })
  @ApiProblems(400, 401, 403, 409)
  async create(@CurrentSubject() subject: Subject, @ValidBody(CreateGateDto) body: CreateGateDto) {
    return {
      ...(await this.gates.create(subject, body)),
      checklistVersionNo: null,
      approvalLineVersionNo: null,
    }
  }

  @Put('order')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '게이트 순서 바꾸기 (관리자)' })
  @ApiProblems(400, 401, 403)
  async reorder(
    @CurrentSubject() subject: Subject,
    @ValidBody(ReorderGatesDto) body: ReorderGatesDto,
  ): Promise<void> {
    await this.gates.reorder(subject, body.gateIds)
  }

  @Patch(':gateId')
  @ApiOkResponse({ type: GateDto, description: '게이트 고치기·사용 중지 (관리자). 삭제는 없다' })
  @ApiProblems(400, 401, 403, 404, 409)
  async update(
    @CurrentSubject() subject: Subject,
    @Param('gateId', ParseUUIDPipe) gateId: string,
    @ValidBody(UpdateGateDto) body: UpdateGateDto,
  ) {
    await this.gates.update(subject, gateId, body)
    const all = await this.gates.list()
    return all.find((g) => g.id === gateId)
  }

  @Get(':gateId/checklist')
  @ApiOkResponse({ type: ChecklistVersionDto, description: '현재(또는 versionNo) 체크리스트 템플릿' })
  @ApiProblems(401, 404)
  async checklist(
    @Param('gateId', ParseUUIDPipe) gateId: string,
    @ValidQuery(TemplateVersionQueryDto) query: TemplateVersionQueryDto,
  ) {
    return iso(await this.gates.checklist(gateId, query.versionNo))
  }

  @Post(':gateId/checklist')
  @ApiCreatedResponse({ type: ChecklistVersionDto, description: '새 체크리스트 버전 발행 (관리자·아키텍트)' })
  @ApiProblems(400, 401, 403, 404)
  async publishChecklist(
    @CurrentSubject() subject: Subject,
    @Param('gateId', ParseUUIDPipe) gateId: string,
    @ValidBody(PublishChecklistDto) body: PublishChecklistDto,
  ) {
    await this.gates.publishChecklist(subject, gateId, body.items)
    return iso(await this.gates.checklist(gateId))
  }

  @Get(':gateId/approval-line')
  @ApiOkResponse({ type: ApprovalLineVersionDto, description: '현재(또는 versionNo) 결재선 틀' })
  @ApiProblems(401, 404)
  async line(
    @Param('gateId', ParseUUIDPipe) gateId: string,
    @ValidQuery(TemplateVersionQueryDto) query: TemplateVersionQueryDto,
  ) {
    return iso(await this.gates.line(gateId, query.versionNo))
  }

  @Post(':gateId/approval-line')
  @ApiCreatedResponse({
    type: ApprovalLineVersionDto,
    description: '새 결재선 틀 버전 발행 (관리자·아키텍트)',
  })
  @ApiProblems(400, 401, 403, 404)
  async publishLine(
    @CurrentSubject() subject: Subject,
    @Param('gateId', ParseUUIDPipe) gateId: string,
    @ValidBody(PublishApprovalLineDto) body: PublishApprovalLineDto,
  ) {
    return iso(await this.gates.publishLine(subject, gateId, body.stages))
  }
}
