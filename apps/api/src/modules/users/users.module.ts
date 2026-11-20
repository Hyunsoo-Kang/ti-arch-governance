import { Module } from '@nestjs/common'
import { GetMeQuery } from './application/get-me.query.js'
import { SUBJECT_READER } from './application/subject.reader.js'
import { USER_ACCOUNTS_REPOSITORY } from './application/user-accounts.repository.js'
import { UserAccounts } from './application/user-accounts.service.js'
import { PrismaSubjectReader } from './infrastructure/prisma-subject.reader.js'
import { PrismaUserAccountsRepository } from './infrastructure/prisma-user-accounts.repository.js'
import { DivisionsController } from './presentation/divisions.controller.js'
import { MeController } from './presentation/me.controller.js'

@Module({
  controllers: [MeController, DivisionsController],
  providers: [
    GetMeQuery,
    UserAccounts,
    { provide: SUBJECT_READER, useClass: PrismaSubjectReader },
    { provide: USER_ACCOUNTS_REPOSITORY, useClass: PrismaUserAccountsRepository },
  ],
  exports: [SUBJECT_READER, UserAccounts, GetMeQuery],
})
export class UsersModule {}
