import { Module } from '@nestjs/common'
import { InboxModule } from '../inbox/index.js'
import { GetMeQuery } from './application/get-me.query.js'
import { GetUserQuery } from './application/get-user.query.js'
import { GrantRoleHandler } from './application/grant-role.handler.js'
import { ListUsersQuery } from './application/list-users.query.js'
import { OnUserSignedUp } from './application/on-user-signed-up.js'
import { RevokeRoleHandler } from './application/revoke-role.handler.js'
import { SetThemeHandler } from './application/set-theme.handler.js'
import { SetUserStatusHandler } from './application/set-user-status.handler.js'
import { SUBJECT_READER } from './application/subject.reader.js'
import { USER_ACCOUNTS_REPOSITORY } from './application/user-accounts.repository.js'
import { UserAccounts } from './application/user-accounts.service.js'
import { USER_ADMIN_REPOSITORY } from './application/user-admin.repository.js'
import { PrismaSubjectReader } from './infrastructure/prisma-subject.reader.js'
import { PrismaUserAccountsRepository } from './infrastructure/prisma-user-accounts.repository.js'
import { PrismaUserRepository } from './infrastructure/prisma-user.repository.js'
import { DivisionsController } from './presentation/divisions.controller.js'
import { MeController } from './presentation/me.controller.js'
import { UsersController } from './presentation/users.controller.js'

import { AdminDirectory } from './application/admin-directory.js'
import { ArchitectDirectory } from './application/architect-directory.js'
import { DivisionDirectory } from './application/division-directory.js'

@Module({
  imports: [InboxModule],
  controllers: [MeController, DivisionsController, UsersController],
  providers: [
    AdminDirectory,
    ArchitectDirectory,
    DivisionDirectory,
    GetMeQuery,
    UserAccounts,
    ListUsersQuery,
    GetUserQuery,
    GrantRoleHandler,
    RevokeRoleHandler,
    SetUserStatusHandler,
    OnUserSignedUp,
    SetThemeHandler,
    { provide: SUBJECT_READER, useClass: PrismaSubjectReader },
    { provide: USER_ACCOUNTS_REPOSITORY, useClass: PrismaUserAccountsRepository },
    { provide: USER_ADMIN_REPOSITORY, useClass: PrismaUserRepository },
  ],
  exports: [SUBJECT_READER, UserAccounts, GetMeQuery, AdminDirectory, ArchitectDirectory, DivisionDirectory],
})
export class UsersModule {}
