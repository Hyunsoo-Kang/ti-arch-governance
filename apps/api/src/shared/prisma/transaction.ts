import { AsyncLocalStorage } from 'node:async_hooks'
import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma/client.js'
import { PrismaService } from './prisma.service.js'

export type Db = Prisma.TransactionClient

const current = new AsyncLocalStorage<Db>()

@Injectable()
export class Database {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  get client(): Db {
    return current.getStore() ?? this.prisma.client
  }

  detached<T>(fn: () => Promise<T>): Promise<T> {
    return current.exit(fn)
  }

  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    if (current.getStore()) return fn()
    return this.prisma.client.$transaction((tx) => current.run(tx, fn), { timeout: 10_000 })
  }
}
