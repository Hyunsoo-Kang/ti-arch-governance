import { Module } from '@nestjs/common'
import { INBOX_REPOSITORY } from './application/inbox.repository'
import { InboxService } from './application/inbox.service'
import { PrismaInboxRepository } from './infrastructure/prisma-inbox.repository'

@Module({
  providers: [InboxService, { provide: INBOX_REPOSITORY, useClass: PrismaInboxRepository }],
  exports: [InboxService],
})
export class InboxModule {}
