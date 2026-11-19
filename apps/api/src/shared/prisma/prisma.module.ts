import { Global, Module } from '@nestjs/common'
import { PrismaService } from './prisma.service'
import { Database } from './transaction'

@Global()
@Module({
  providers: [PrismaService, Database],
  exports: [Database],
})
export class PrismaModule {}
