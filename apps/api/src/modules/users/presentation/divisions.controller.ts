import { Controller, Get, Inject } from '@nestjs/common'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { Public } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { DivisionDto, OrgUnitDto } from './dto/me.dto.js'

@ApiTags('divisions')
@Controller()
export class DivisionsController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get('org')
  @Public()
  @ApiOkResponse({ type: [OrgUnitDto], description: '가입 화면의 담당·팀 목록' })
  async org(): Promise<OrgUnitDto[]> {
    const units = await this.db.client.orgUnit.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { teams: { orderBy: { sortOrder: 'asc' }, select: { code: true, name: true } } },
    })
    return units.map((u) => ({ code: u.code, name: u.name, teams: u.teams }))
  }

  @Get('divisions')
  @Public()
  @ApiOkResponse({ type: [DivisionDto] })
  list(): Promise<DivisionDto[]> {
    return this.db.client.division.findMany({
      orderBy: { sortOrder: 'asc' },
      select: { id: true, code: true, name: true },
    })
  }
}
