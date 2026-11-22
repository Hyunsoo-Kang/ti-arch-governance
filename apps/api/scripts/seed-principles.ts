import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { PrincipleReview } from '../src/modules/principles/application/principle-review.js'
import { PrincipleWriter } from '../src/modules/principles/application/principle-writer.js'
import { SUBJECT_READER, type SubjectReader } from '../src/modules/users/index.js'
import { Database } from '../src/shared/prisma/transaction.js'

const WORDS = ['클라우드', '이벤트', '보안', '관측', '데이터', '연계', '컨테이너', '캐시', '배포', '복원력']

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const count = Number(process.argv[2] ?? '300')
  if (!Number.isInteger(count) || count < 1 || count > 2000)
    throw new Error('사용법: seed:principles <1~2000>')
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] })
  try {
    const db = app.get(Database, { strict: false }).client
    const subjects = app.get<SubjectReader>(SUBJECT_READER, { strict: false })
    const author = await db.user.findUnique({ where: { email: 'seed-kim-ta@example.com' } })
    const reviewer = await db.user.findUnique({ where: { email: 'seed-seo-ta@example.com' } })
    if (!author || !reviewer) throw new Error('먼저 pnpm --filter api seed:dev 를 실행하세요')
    const [kim, seo] = await Promise.all([subjects.load(author.id), subjects.load(reviewer.id)])
    if (!kim || !seo) throw new Error('시험 사용자를 읽지 못했다')
    const writer = app.get(PrincipleWriter, { strict: false })
    const review = app.get(PrincipleReview, { strict: false })
    const started = Date.now()
    for (let i = 0; i < count; i++) {
      const word = WORDS[i % WORDS.length] ?? '원칙'
      const { code } = await writer.create(kim, {
        area: 'TA',
        name: `${word} 성능 원칙 ${i + 1}`,
        scope: { kind: 'divisions', codes: ['FIN'] },
        statement: `${word} 영역의 시험 서술 ${i + 1}. `.repeat(20),
        rationale: `${word} 근거 `.repeat(40),
        implications: `- ${word} 시사점 ${i + 1}`,
      })
      await review.request(kim, code, 1, undefined, [seo.userId])
      await review.decide(seo, code, 1, { decision: 'approve' })
    }
    process.stdout.write(`승인된 TA 원칙 ${count}개 (${((Date.now() - started) / 1000).toFixed(1)}초)\n`)
  } finally {
    await app.close()
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
