import { Controller, Get, Inject } from '@nestjs/common'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ValidQuery } from '../../../shared/http/valid-body.js'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { KnowledgeGapsQuery } from '../application/knowledge-gaps.query.js'
import { SampleWriter } from '../application/sample-writer.js'
import { KnowledgeGapsDto, KnowledgeGapsQueryDto } from './dto/knowledge-gaps.dto.js'
import { AiSamplesDto } from './dto/samples.dto.js'

@ApiTags('advisor')
@Controller('advisor')
export class AdvisorInsightsController {
  constructor(
    @Inject(SampleWriter) private readonly writer: SampleWriter,
    @Inject(KnowledgeGapsQuery) private readonly gaps: KnowledgeGapsQuery,
  ) {}

  @Get('samples')
  @ApiOkResponse({
    type: AiSamplesDto,
    description:
      '화면 예시 문장(047) — 로그인한 누구나. 비었거나 하루가 지났으면 뒤에서 새로 만든다(이번 응답은 기다리지 않음)',
  })
  @ApiProblems(401)
  async samples(): Promise<AiSamplesDto> {
    const pool = await this.writer.current()
    return { ...pool.samples, generatedAt: pool.generatedAt?.toISOString() ?? null }
  }

  @Get('knowledge-gaps')
  @ApiOkResponse({
    type: KnowledgeGapsDto,
    description:
      '사내 지식 공백 지도(048) — 아키텍트는 자기 부문, 관리자·감사자는 전체. 요청 원문·요청자는 내지 않는다',
  })
  @ApiProblems(400, 401, 403)
  knowledgeGaps(
    @CurrentSubject() subject: Subject,
    @ValidQuery(KnowledgeGapsQueryDto) query: KnowledgeGapsQueryDto,
  ): Promise<KnowledgeGapsDto> {
    return this.gaps.execute(subject, {
      days: query.days ?? 90,
      page: query.page ?? 1,
      limit: query.limit ?? 10,
      ...(query.division ? { division: query.division } : {}),
      ...(query.stage ? { stage: query.stage } : {}),
      ...(query.q ? { q: query.q } : {}),
    })
  }
}
