import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql'
import type { TestProject } from 'vitest/node'
import { createPrismaClient } from '../../src/shared/prisma/prisma.service.js'
import { DIVISIONS } from '../../prisma/divisions.js'
import { seedTechCategories, TAXONOMY_TERMS } from '../../prisma/taxonomy.js'

declare module 'vitest' {
  export interface ProvidedContext {
    ownerUrl: string
    appUrl: string
  }
}

let container: StartedPostgreSqlContainer | undefined

export async function setup(project: TestProject): Promise<void> {
  container = await new PostgreSqlContainer('postgres:17').withDatabase('tig').start()
  const ownerUrl = container.getConnectionUri()
  const appUrl = ownerUrl.replace(`${container.getUsername()}:${container.getPassword()}`, 'app_rw:app_rw')

  const owner = createPrismaClient(ownerUrl)
  await owner.$executeRawUnsafe(`CREATE ROLE app_rw LOGIN PASSWORD 'app_rw'`)
  const require = createRequire(import.meta.url)
  const manifest = require.resolve('prisma/package.json')
  const { bin } = require(manifest) as { bin: { prisma: string } }
  execFileSync(process.execPath, [resolve(dirname(manifest), bin.prisma), 'migrate', 'deploy'], {
    env: { ...process.env, MIGRATION_DATABASE_URL: ownerUrl },
    stdio: 'ignore',
  })
  for (const division of DIVISIONS) await owner.division.create({ data: division })
  for (const term of TAXONOMY_TERMS) await owner.taxonomyTerm.create({ data: term })
  await seedTechCategories(owner)
  await owner.$disconnect()

  project.provide('ownerUrl', ownerUrl)
  project.provide('appUrl', appUrl)
}

export async function teardown(): Promise<void> {
  await container?.stop()
}
