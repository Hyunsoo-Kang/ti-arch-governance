import { Global, Module } from '@nestjs/common'
import { PrismaService } from './prisma.service.js'
import { Database } from './transaction.js'

@Global()
@Module({
  providers: [PrismaService, Database],
  exports: [Database],
})
export class PrismaModule {}
