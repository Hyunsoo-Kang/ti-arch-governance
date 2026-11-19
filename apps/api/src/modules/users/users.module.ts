import { Module } from '@nestjs/common'
import { SUBJECT_READER } from './application/subject.reader'
import { PrismaSubjectReader } from './infrastructure/prisma-subject.reader'

@Module({
  providers: [{ provide: SUBJECT_READER, useClass: PrismaSubjectReader }],
  exports: [SUBJECT_READER],
})
export class UsersModule {}
