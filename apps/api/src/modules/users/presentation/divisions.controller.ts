import { Controller, Get, Inject } from '@nestjs/common'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { Public } from '../../../shared/authz/index'
import { Database } from '../../../shared/prisma/transaction'
import { DivisionDto } from './dto/me.dto'

@ApiTags('divisions')
@Controller('divisions')
export class DivisionsController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get()
  @Public()
  @ApiOkResponse({ type: [DivisionDto] })
  list(): Promise<DivisionDto[]> {
    return this.db.client.division.findMany({
      orderBy: { sortOrder: 'asc' },
      select: { id: true, code: true, name: true },
    })
  }
}
