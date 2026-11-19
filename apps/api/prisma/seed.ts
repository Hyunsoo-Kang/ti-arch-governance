import { existsSync } from 'node:fs'
import { createPrismaClient } from '../src/shared/prisma/prisma.service'
import { DIVISIONS } from './divisions'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')

async function main(): Promise<void> {
  const url = process.env['MIGRATION_DATABASE_URL']
  if (!url) throw new Error('MIGRATION_DATABASE_URL이 필요하다')
  const prisma = createPrismaClient(url)
  try {
    for (const division of DIVISIONS) {
      await prisma.division.upsert({
        where: { code: division.code },
        update: { name: division.name, sortOrder: division.sortOrder },
        create: division,
      })
    }
  } finally {
    await prisma.$disconnect()
  }
}

void main()
