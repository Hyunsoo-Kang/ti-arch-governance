import { Controller, Get, HttpCode, Inject, Patch } from '@nestjs/common'
import { ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody } from '../../../shared/http/valid-body.js'
import { GetMeQuery } from '../application/get-me.query.js'
import { SetThemeHandler } from '../application/set-theme.handler.js'
import { MeDto, PreferencesDto } from './dto/users.dto.js'

@ApiTags('me')
@Controller('me')
export class MeController {
  constructor(
    @Inject(GetMeQuery) private readonly getMe: GetMeQuery,
    @Inject(SetThemeHandler) private readonly setTheme: SetThemeHandler,
  ) {}

  @Get()
  @ApiOkResponse({ type: MeDto })
  @ApiProblems(401)
  me(@CurrentSubject() subject: Subject): Promise<MeDto> {
    return this.getMe.execute(subject.userId)
  }

  @Patch('preferences')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '저장됨' })
  @ApiProblems(400, 401)
  async preferences(
    @CurrentSubject() subject: Subject,
    @ValidBody(PreferencesDto) body: PreferencesDto,
  ): Promise<void> {
    await this.setTheme.execute(subject.userId, body.theme)
  }
}
