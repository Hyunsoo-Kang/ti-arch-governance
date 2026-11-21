import { existsSync } from 'node:fs'
import { createPrismaClient } from '../src/shared/prisma/prisma.service.js'
import { DIVISIONS } from './divisions.js'
import { ORG_UNITS } from './org.js'
import { TAXONOMY_TERMS } from './taxonomy.js'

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
    for (const [unitOrder, unit] of ORG_UNITS.entries()) {
      const saved = await prisma.orgUnit.upsert({
        where: { code: unit.code },
        update: { name: unit.name, sortOrder: unitOrder },
        create: { code: unit.code, name: unit.name, sortOrder: unitOrder },
      })
      for (const [teamOrder, team] of unit.teams.entries()) {
        await prisma.team.upsert({
          where: { code: team.code },
          update: { name: team.name, orgUnitId: saved.id, sortOrder: teamOrder },
          create: { code: team.code, name: team.name, orgUnitId: saved.id, sortOrder: teamOrder },
        })
      }
    }
    for (const term of TAXONOMY_TERMS) {
      await prisma.taxonomyTerm.upsert({
        where: { scheme_code: { scheme: term.scheme, code: term.code } },
        update: {},
        create: term,
      })
    }
  } finally {
    await prisma.$disconnect()
  }
}

void main()
