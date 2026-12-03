import { Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post } from '@nestjs/common'
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { GetUserQuery } from '../application/get-user.query.js'
import { GrantRoleHandler } from '../application/grant-role.handler.js'
import { ListUsersQuery } from '../application/list-users.query.js'
import { RevokeRoleHandler } from '../application/revoke-role.handler.js'
import { SetUserStatusHandler } from '../application/set-user-status.handler.js'
import { RoleAssignmentDto } from './dto/me.dto.js'
import {
  ListUsersQueryDto,
  RoleGrantDto,
  UserDetailDto,
  UserPageDto,
  UserStatusDto,
} from './dto/users.dto.js'
import { pageOf } from '../../../shared/http/pagination.js'

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(
    @Inject(ListUsersQuery) private readonly listUsers: ListUsersQuery,
    @Inject(GetUserQuery) private readonly getUser: GetUserQuery,
    @Inject(GrantRoleHandler) private readonly grantRole: GrantRoleHandler,
    @Inject(RevokeRoleHandler) private readonly revokeRole: RevokeRoleHandler,
    @Inject(SetUserStatusHandler) private readonly setStatus: SetUserStatusHandler,
  ) {}

  @Get()
  @ApiOkResponse({ type: UserPageDto })
  @ApiProblems(400, 401, 403)
  list(@CurrentSubject() subject: Subject, @ValidQuery(ListUsersQueryDto) query: ListUsersQueryDto) {
    return this.listUsers.execute(subject, {
      q: query.q,
      unassigned: query.unassigned,
      status: query.status,
      ...pageOf(query),
    })
  }

  @Get(':userId')
  @ApiOkResponse({ type: UserDetailDto })
  @ApiProblems(401, 403, 404)
  detail(@CurrentSubject() subject: Subject, @Param('userId') userId: string): Promise<UserDetailDto> {
    return this.getUser.execute(subject, userId)
  }

  @Patch(':userId')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '변경됨. 비활성 시 세션 즉시 폐기' })
  @ApiProblems(400, 401, 403, 404, 409)
  async status(
    @CurrentSubject() subject: Subject,
    @Param('userId') userId: string,
    @ValidBody(UserStatusDto) body: UserStatusDto,
  ): Promise<void> {
    await this.setStatus.execute(subject, userId, body.status)
  }

  @Post(':userId/roles')
  @ApiCreatedResponse({ type: RoleAssignmentDto })
  @ApiProblems(400, 401, 403, 404, 409)
  grant(
    @CurrentSubject() subject: Subject,
    @Param('userId') userId: string,
    @ValidBody(RoleGrantDto) body: RoleGrantDto,
  ): Promise<RoleAssignmentDto> {
    return this.grantRole.execute(subject, userId, body)
  }

  @Delete(':userId/roles/:assignmentId')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '회수됨. 행은 남고 revokedAt이 기록된다' })
  @ApiProblems(401, 403, 404, 409)
  async revoke(
    @CurrentSubject() subject: Subject,
    @Param('userId') userId: string,
    @Param('assignmentId') assignmentId: string,
  ): Promise<void> {
    await this.revokeRole.execute(subject, userId, assignmentId)
  }
}
