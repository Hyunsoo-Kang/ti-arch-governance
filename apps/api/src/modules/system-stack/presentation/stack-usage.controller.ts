import { Controller, Get, Inject, Query } from '@nestjs/common'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type DivisionCode, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { StackUsageQuery } from '../application/stack-usage.js'
import { StackUsageDto, StackUsageQueryDto } from './dto/stack-usage.dto.js'

@ApiTags('systems')
@Controller('stack-usage')
export class StackUsageController {
  constructor(@Inject(StackUsageQuery) private readonly query: StackUsageQuery) {}

  @Get()
  @ApiOkResponse({
    type: StackUsageDto,
    description:
      '기술별로 모은 시스템 설치 버전과 기준선 수준·지원 종료·취약점 (049 기술 레이더). 볼 수 있는 부문만',
  })
  @ApiProblems(400, 401)
  usage(@CurrentSubject() subject: Subject, @Query() query: StackUsageQueryDto): Promise<StackUsageDto> {
    return this.query.usage(subject, { division: query.division as DivisionCode | undefined })
  }
}
