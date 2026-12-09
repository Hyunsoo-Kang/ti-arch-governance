import { Controller, Get, Inject } from '@nestjs/common'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { Public } from '../../../shared/authz/index.js'
import { DivisionDirectory } from '../application/division-directory.js'
import { DivisionDto, OrgUnitDto } from './dto/me.dto.js'

@ApiTags('divisions')
@Controller()
export class DivisionsController {
  constructor(@Inject(DivisionDirectory) private readonly directory: DivisionDirectory) {}

  @Get('org')
  @Public()
  @ApiOkResponse({ type: [OrgUnitDto], description: '가입 화면의 담당·팀 목록' })
  org(): Promise<OrgUnitDto[]> {
    return this.directory.listOrgUnits()
  }

  @Get('divisions')
  @Public()
  @ApiOkResponse({ type: [DivisionDto] })
  list(): Promise<DivisionDto[]> {
    return this.directory.list()
  }
}
