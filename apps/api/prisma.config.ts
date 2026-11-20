import { existsSync } from 'node:fs'
import { defineConfig } from 'prisma/config'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')

export default defineConfig({
  schema: 'prisma/schema',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node --import @swc-node/register/esm-register prisma/seed.ts',
  },
  datasource: {
    url: process.env['MIGRATION_DATABASE_URL'] ?? '',
  },
})
