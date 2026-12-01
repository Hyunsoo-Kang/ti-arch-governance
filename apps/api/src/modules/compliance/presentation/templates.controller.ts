import { Controller, Get, Inject, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common'
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { TemplatesService } from '../application/templates.service.js'
import type { ItemInput } from '../domain/templates.js'
import {
  ApprovalLineDto,
  CreateTemplateDto,
  PublishLineDto,
  PublishTemplateDto,
  TemplateDto,
  type TemplateItemInputDto,
  TemplateQueryDto,
  TemplateVersionDto,
  UpdateTemplateDto,
} from './dto/compliance.dto.js'

const items = (input: readonly TemplateItemInputDto[]): ItemInput[] =>
  input.map((i) => ({
    no: i.no,
    question: i.question,
    guide: i.guide ?? null,
    required: i.required,
    evidenceRequired: i.evidenceRequired,
    area: i.area ?? null,
    grounds: (i.grounds ?? []).map((g) => ({
      code: g.code,
      versionNo: g.versionNo,
      ...(g.itemNo ? { itemNo: g.itemNo } : {}),
    })),
  }))

/** 평가표·결재선 틀(US9, FR-001~FR-004) */
@ApiTags('compliance-templates')
@Controller('compliance/templates')
export class ComplianceTemplatesController {
  constructor(@Inject(TemplatesService) private readonly templates: TemplatesService) {}

  @Get()
  @ApiOkResponse({ type: [TemplateDto], description: '평가표 목록' })
  @ApiProblems(401)
  list() {
    return this.templates.list()
  }

  @Post()
  @ApiCreatedResponse({ type: TemplateDto, description: '평가표 만들기 — 관리자·아키텍트' })
  @ApiProblems(400, 401, 403, 409, 422)
  create(@CurrentSubject() subject: Subject, @ValidBody(CreateTemplateDto) body: CreateTemplateDto) {
    return this.templates.create(subject, {
      name: body.name,
      description: body.description,
      items: items(body.items),
      passThreshold: body.passThreshold,
      stages: body.stages.map((s) => ({ name: s.name, area: s.area })),
    })
  }

  @Get(':id')
  @ApiOkResponse({ type: TemplateDto, description: '평가표 상세(근거 변경 표시)' })
  @ApiProblems(401, 404)
  get(@Param('id', ParseUUIDPipe) id: string, @ValidQuery(TemplateQueryDto) query: TemplateQueryDto) {
    return this.templates.get(id, query.versionNo)
  }

  @Patch(':id')
  @ApiOkResponse({ type: TemplateDto, description: '이름·설명·사용 여부(삭제 없음)' })
  @ApiProblems(400, 401, 403, 404, 409)
  update(
    @CurrentSubject() subject: Subject,
    @Param('id', ParseUUIDPipe) id: string,
    @ValidBody(UpdateTemplateDto) body: UpdateTemplateDto,
  ) {
    return this.templates.update(subject, id, body)
  }

  @Post(':id/versions')
  @ApiCreatedResponse({ type: TemplateVersionDto, description: '평가표 항목 저장 = 새 버전' })
  @ApiProblems(400, 401, 403, 404, 422)
  publish(
    @CurrentSubject() subject: Subject,
    @Param('id', ParseUUIDPipe) id: string,
    @ValidBody(PublishTemplateDto) body: PublishTemplateDto,
  ) {
    return this.templates.publish(subject, id, items(body.items), body.passThreshold)
  }

  @Post(':id/approval-line')
  @ApiCreatedResponse({ type: ApprovalLineDto, description: '결재선 틀 저장 = 새 버전' })
  @ApiProblems(400, 401, 403, 404)
  publishLine(
    @CurrentSubject() subject: Subject,
    @Param('id', ParseUUIDPipe) id: string,
    @ValidBody(PublishLineDto) body: PublishLineDto,
  ) {
    return this.templates.publishLine(
      subject,
      id,
      body.stages.map((s) => ({ name: s.name, area: s.area })),
    )
  }
}
