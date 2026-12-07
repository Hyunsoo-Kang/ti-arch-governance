import { Controller, Get, Inject } from '@nestjs/common'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { SampleWriter } from '../application/sample-writer.js'
import { AiSamplesDto } from './dto/samples.dto.js'

@ApiTags('advisor')
@Controller('advisor')
export class AdvisorSamplesController {
  constructor(@Inject(SampleWriter) private readonly writer: SampleWriter) {}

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
}
