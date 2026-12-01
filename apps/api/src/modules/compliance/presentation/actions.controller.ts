import { Controller, Get, HttpCode, Inject, Param, ParseIntPipe, Patch, Post } from '@nestjs/common'
import { ApiCreatedResponse, ApiOkResponse, ApiParam, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody } from '../../../shared/http/valid-body.js'
import { ActionsService } from '../application/actions.service.js'
import { CMP_CODE } from './assessments.controller.js'
import { ActionDto, ActionInputDto, ActionTransitionDto } from './dto/compliance.dto.js'

/** 시정 조치(US6, FR-034~FR-036) */
@ApiTags('compliance-actions')
@Controller('compliance/assessments/:code/actions')
export class ComplianceActionsController {
  constructor(@Inject(ActionsService) private readonly actions: ActionsService) {}

  @Get()
  @ApiParam(CMP_CODE)
  @ApiOkResponse({ type: [ActionDto], description: '시정 조치 목록' })
  @ApiProblems(401, 404)
  list(@CurrentSubject() subject: Subject, @Param('code') code: string) {
    return this.actions.list(subject, code)
  }

  @Post()
  @ApiParam(CMP_CODE)
  @ApiCreatedResponse({ type: ActionDto, description: '시정 조치 만들기 — 판정자·결재자, 미준수 항목에만' })
  @ApiProblems(400, 401, 403, 404)
  create(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidBody(ActionInputDto) body: ActionInputDto,
  ) {
    return this.actions.create(subject, code, body)
  }

  @Get(':no')
  @ApiParam(CMP_CODE)
  @ApiOkResponse({ type: ActionDto, description: '시정 조치 하나(이력 포함)' })
  @ApiProblems(401, 404)
  get(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('no', ParseIntPipe) no: number,
  ) {
    return this.actions.get(subject, code, no)
  }

  @Patch(':no')
  @ApiParam(CMP_CODE)
  @ApiOkResponse({ type: ActionDto, description: '고치기·담당자·기한 변경' })
  @ApiProblems(400, 401, 403, 404, 409)
  update(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('no', ParseIntPipe) no: number,
    @ValidBody(ActionInputDto) body: ActionInputDto,
  ) {
    return this.actions.update(subject, code, no, body)
  }

  @Post(':no/transitions')
  @HttpCode(200)
  @ApiParam(CMP_CODE)
  @ApiOkResponse({ type: ActionDto, description: '조치함·종결·다시 열기' })
  @ApiProblems(400, 401, 403, 404, 409)
  transition(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('no', ParseIntPipe) no: number,
    @ValidBody(ActionTransitionDto) body: ActionTransitionDto,
  ) {
    return this.actions.transition(subject, code, no, {
      action: body.action,
      note: body.note,
      links: body.links?.map((l) => ({ name: l.name, url: l.url })),
    })
  }
}
