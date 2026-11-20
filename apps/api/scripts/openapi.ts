import 'reflect-metadata'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { configureApp } from '../src/app.factory.js'
import { buildOpenApiDocument } from '../src/shared/http/openapi.js'

const outPath = join(import.meta.dirname, '..', 'src', 'openapi.json')

async function main(): Promise<void> {
  const app = await NestFactory.create(AppModule, { preview: true, logger: false, abortOnError: false })
  configureApp(app)
  const next = `${JSON.stringify(buildOpenApiDocument(app), null, 2)}\n`
  await app.close()

  if (!process.argv.includes('--check')) {
    await writeFile(outPath, next)
    return
  }
  const current = await readFile(outPath, 'utf8').catch(() => '')
  if (current !== next) {
    console.error('openapi.json이 코드와 다릅니다. pnpm --filter api openapi 를 실행하세요.')
    process.exitCode = 1
  }
}

void main()
