import { Module } from '@nestjs/common'
import { INBOX_REPOSITORY } from './application/inbox.repository.js'
import { InboxService } from './application/inbox.service.js'
import { ListInboxQuery } from './application/list-inbox.query.js'
import { PrismaInboxRepository } from './infrastructure/prisma-inbox.repository.js'
import { InboxController } from './presentation/inbox.controller.js'

@Module({
  controllers: [InboxController],
  providers: [InboxService, ListInboxQuery, { provide: INBOX_REPOSITORY, useClass: PrismaInboxRepository }],
  exports: [InboxService],
})
export class InboxModule {}
