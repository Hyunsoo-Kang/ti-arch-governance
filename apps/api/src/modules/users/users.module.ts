import { Module } from '@nestjs/common'
import { GetMeQuery } from './application/get-me.query'
import { SUBJECT_READER } from './application/subject.reader'
import { USER_ACCOUNTS_REPOSITORY } from './application/user-accounts.repository'
import { UserAccounts } from './application/user-accounts.service'
import { PrismaSubjectReader } from './infrastructure/prisma-subject.reader'
import { PrismaUserAccountsRepository } from './infrastructure/prisma-user-accounts.repository'
import { DivisionsController } from './presentation/divisions.controller'
import { MeController } from './presentation/me.controller'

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
