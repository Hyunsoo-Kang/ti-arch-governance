import { Controller, Get, Inject } from '@nestjs/common'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index'
import { ApiProblems } from '../../../shared/http/api-problem.decorator'
import { GetMeQuery } from '../application/get-me.query'
import { MeDto } from './dto/me.dto'

@ApiTags('me')
@Controller('me')
export class MeController {
  constructor(@Inject(GetMeQuery) private readonly getMe: GetMeQuery) {}

  @Get()
  @ApiOkResponse({ type: MeDto })
  @ApiProblems(401)
  me(@CurrentSubject() subject: Subject): Promise<MeDto> {
    return this.getMe.execute(subject.userId)
  }
}
