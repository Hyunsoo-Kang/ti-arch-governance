import { inject } from 'vitest'
import type { PrismaClient } from '../../src/generated/prisma/client.js'
import { createPrismaClient } from '../../src/shared/prisma/prisma.service.js'

let owner: PrismaClient | undefined

export function ownerDb(): PrismaClient {
  owner ??= createPrismaClient(inject('ownerUrl'))
  return owner
}

export function appDb(): PrismaClient {
  return createPrismaClient(inject('appUrl'))
}

export async function resetDatabase(): Promise<void> {
  const db = ownerDb()
  const tables = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename NOT IN ('division', 'org_unit', 'team', 'taxonomy_term', '_prisma_migrations')`
  if (tables.length === 0) return
  const list = tables.map((t) => `"${t.tablename}"`).join(', ')
  await db.$transaction([
    db.$executeRawUnsafe(`SET LOCAL session_replication_role = replica`),
    db.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`),
  ])
}

export async function divisionId(code: string): Promise<string> {
  const division = await ownerDb().division.findUniqueOrThrow({ where: { code } })
  return division.id
}
