import { Module } from '@nestjs/common'
import { INBOX_REPOSITORY } from './application/inbox.repository.js'
import { InboxService } from './application/inbox.service.js'
import { PrismaInboxRepository } from './infrastructure/prisma-inbox.repository.js'

@Module({
  providers: [InboxService, { provide: INBOX_REPOSITORY, useClass: PrismaInboxRepository }],
  exports: [InboxService],
})
export class InboxModule {}
