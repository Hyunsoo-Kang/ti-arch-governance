import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { RequestQueries } from '../src/modules/advisor/application/request.queries.js'
import { RequestService } from '../src/modules/advisor/application/request.service.js'
import { InlineRunner } from '../src/modules/advisor/infrastructure/inline-runner.js'
import { SUBJECT_READER, type SubjectReader } from '../src/modules/users/index.js'
import { Database } from '../src/shared/prisma/transaction.js'

/**
 * 실제 제공자 스모크(007 T053, quickstart): 고정 요구사항으로 권고를 끝까지 돌려 상태·확인률·소요를 출력한다.
 * 키가 있을 때만, 로컬·시연 데이터로. CI에서는 돌리지 않는다.
 */
const CASES = [
  '정산 배치를 CentOS 서버에서 돌리고 Oracle DB를 쓴다. 야간 배치는 3시간 안에 끝나야 한다.',
  '고객 포털을 새로 만들고 회원 인증은 기존 회원 포털과 같이 쓴다. 트래픽은 평시 대비 이벤트 때 5배까지 늘어난다.',
  '주문 플랫폼 데이터를 실시간으로 정산 시스템에 넘기고 싶다. 메시지 유실이 없어야 한다.',
]

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓰지 않는다')
  if (!process.env['ANTHROPIC_API_KEY'] && !process.env['GOOGLE_GENERATIVE_AI_API_KEY'])
    throw new Error('ANTHROPIC_API_KEY 또는 GOOGLE_GENERATIVE_AI_API_KEY가 필요하다')
  process.env['AI_PROVIDER'] = 'live'
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] })
  try {
    const db = app.get(Database)
    const email = process.argv[2] ?? 'seed-park-delivery@example.com'
    const user = await db.client.user.findUnique({ where: { email }, select: { id: true } })
    if (!user) throw new Error(`사용자 없음: ${email}(seed:reviews demo 먼저)`)
    const actor = await app.get<SubjectReader>(SUBJECT_READER).load(user.id)
    if (!actor) throw new Error('사용자 권한을 읽을 수 없음')
    const count = Math.min(CASES.length, Number(process.argv[3] ?? CASES.length))
    for (const [index, requirement] of CASES.slice(0, count).entries()) {
      const started = Date.now()
      const { id } = await app
        .get(RequestService)
        .createAdvice(actor, { requirement: `${requirement} (스모크 ${Date.now()})`, divisionCode: 'FIN' })
      await app.get(InlineRunner).settle()
      const view = await app.get(RequestQueries).detail(actor, id)
      const claims = view.advice ? Object.values(view.advice.sections).flat() : []
      console.log(
        [
          `#${index + 1} ${view.status}${view.failure ? `(${view.failure})` : ''}`,
          `확인률 ${view.advice && view.advice.citationTotal > 0 ? Math.round((view.advice.citationVerified / view.advice.citationTotal) * 100) : '-'}%`,
          `인용 ${view.advice?.citationVerified ?? 0}/${view.advice?.citationTotal ?? 0}`,
          `주장 ${claims.length}`,
          `도구 ${view.progress.toolCalls}`,
          `${Math.round((Date.now() - started) / 1000)}초`,
          view.limitReached ? '한도 도달' : '',
        ]
          .filter(Boolean)
          .join(' · '),
      )
    }
  } finally {
    await app.close()
  }
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
