import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { ArtifactKernel, parseCitation } from '../src/modules/artifacts/index.js'
import { SUBJECT_READER, type SubjectReader } from '../src/modules/users/index.js'
import { Database } from '../src/shared/prisma/transaction.js'

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const target = process.argv[2] ?? ''
  if (!parseCitation(target)) throw new Error('사용법: seed:reference <CODE@vN>')
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] })
  try {
    const db = app.get(Database, { strict: false }).client
    const user = await db.user.findUnique({ where: { email: 'seed-kim-ta@example.com' } })
    if (!user) throw new Error('먼저 pnpm --filter api seed:dev 를 실행하세요')
    const actor = await app.get<SubjectReader>(SUBJECT_READER, { strict: false }).load(user.id)
    if (!actor) throw new Error('시험 사용자를 읽지 못했다')
    const kernel = app.get(ArtifactKernel, { strict: false })
    const { code } = await kernel.create(actor, {
      type: 'BSL',
      architectArea: 'TA',
      divisionCodes: ['FIN'],
      title: `${target} 참조 시험 기준선`,
      summary: '시험용',
      body: { text: '시험' },
      bodySchema: 'baseline@1',
    })
    await kernel.addReference(actor, { code, versionNo: 1 }, target, 'grounds')
    process.stdout.write(`${code}@v1 → ${target}\n`)
  } finally {
    await app.close()
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
