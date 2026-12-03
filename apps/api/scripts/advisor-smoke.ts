import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { ChatRunner } from '../src/modules/advisor/application/chat-runner.js'
import { ChatService } from '../src/modules/advisor/application/chat.service.js'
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

/** 채팅(008 T040): 맥락 없음·ADR 맥락. 첫 단계·첫 글자·완료 시간을 잰다 */
const CHAT_CASES: { question: string; context: { kind: 'artifact'; ref: string }[] }[] = [
  { question: '금융 부문 배치 서버 OS는 뭘 써야 해? CentOS를 계속 써도 돼?', context: [] },
  {
    question: '이 ADR 요약하고 기준선과 어긋나는 점이 있으면 알려 줘',
    context: [{ kind: 'artifact', ref: 'ADR-0004' }],
  },
]

/** 009 AI 배치 결과 한 줄: 사용 여부·첫 구획·버린 수·시간 */
async function layoutNote(db: Database, id: string): Promise<string> {
  const row = await db.client.aiAdviceSurface.findUnique({ where: { requestId: id } })
  if (!row) return '배치 없음'
  if (row.fallback) return `기본 배치(${row.fallbackReason ?? '-'})`
  const components = row.components as {
    id: string
    component: string
    children?: string[]
    child?: string
    claims?: string[]
  }[]
  const byId = new Map(components.map((c) => [c.id, c]))
  const first = byId.get(byId.get('root')?.children?.[0] ?? '')
  const inner = (c: typeof first): string =>
    !c
      ? '-'
      : c.component === 'Section' || c.component === 'Column'
        ? inner(byId.get(c.child ?? c.children?.[0] ?? ''))
        : c.component
  const dropped = Object.values(row.dropped as Record<string, number>).reduce((a, b) => a + b, 0)
  return `AI 배치 · 첫 구획 ${inner(first)} · 컴포넌트 ${row.componentCount} · 버림 ${dropped} · ${(row.layoutMs / 1000).toFixed(1)}초`
}

type App = Awaited<ReturnType<typeof NestFactory.createApplicationContext>>
type Actor = NonNullable<Awaited<ReturnType<SubjectReader['load']>>>

const seconds = (ms?: number) => (ms === undefined ? '-' : `${(ms / 1000).toFixed(1)}초`)

async function smokeAdvice(app: App, actor: Actor, index: number, requirement: string): Promise<string> {
  const started = Date.now()
  const { id } = await app
    .get(RequestService)
    .createAdvice(actor, { requirement: `${requirement} (스모크 ${Date.now()})`, divisionCode: 'FIN' })
  await app.get(InlineRunner).settle()
  const view = await app.get(RequestQueries).detail(actor, id)
  const claims = view.advice ? Object.values(view.advice.sections).flat() : []
  return [
    `#${index + 1} ${view.status}${view.failure ? `(${view.failure})` : ''}`,
    `확인률 ${view.advice && view.advice.citationTotal > 0 ? Math.round((view.advice.citationVerified / view.advice.citationTotal) * 100) : '-'}%`,
    `인용 ${view.advice?.citationVerified ?? 0}/${view.advice?.citationTotal ?? 0}`,
    `주장 ${claims.length}`,
    `도구 ${view.progress.toolCalls}`,
    `${Math.round((Date.now() - started) / 1000)}초`,
    view.limitReached ? '한도 도달' : '',
    await layoutNote(app.get(Database), id),
  ]
    .filter(Boolean)
    .join(' · ')
}

async function smokeChat(
  app: App,
  actor: Actor,
  index: number,
  c: (typeof CHAT_CASES)[number],
): Promise<string> {
  const started = Date.now()
  const marks: { step?: number; text?: number } = {}
  const turn = await app.get(ChatService).ask(actor, { question: c.question, context: c.context })
  await app.get(ChatRunner).run(turn.id, (event) => {
    if (event.type === 'step') marks.step ??= Date.now() - started
    if (event.type === 'delta') marks.text ??= Date.now() - started
  })
  const saved = await app.get(Database).client.aiChatTurn.findUniqueOrThrow({ where: { id: turn.id } })
  return [
    `채팅 #${index + 1} ${saved.status}${saved.failure ? `(${saved.failure})` : ''}`,
    `확인률 ${saved.verifiedRate === null ? '-' : Math.round(saved.verifiedRate * 100)}%`,
    `지운 인용 ${saved.removedCitations}`,
    `첫 단계 ${seconds(marks.step)}`,
    `첫 글자 ${seconds(marks.text)}`,
    `완료 ${seconds(Date.now() - started)}`,
  ].join(' · ')
}

async function smokeActor(app: App, email: string): Promise<Actor> {
  const user = await app.get(Database).client.user.findUnique({ where: { email }, select: { id: true } })
  if (!user) throw new Error(`사용자 없음: ${email}(seed:reviews demo 먼저)`)
  const actor = await app.get<SubjectReader>(SUBJECT_READER).load(user.id)
  if (!actor) throw new Error('사용자 권한을 읽을 수 없음')
  return actor
}

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓰지 않는다')
  if (!process.env['ANTHROPIC_API_KEY'] && !process.env['GOOGLE_GENERATIVE_AI_API_KEY'])
    throw new Error('ANTHROPIC_API_KEY 또는 GOOGLE_GENERATIVE_AI_API_KEY가 필요하다')
  process.env['AI_PROVIDER'] = 'live'
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] })
  try {
    const actor = await smokeActor(app, process.argv[2] ?? 'seed-park-delivery@example.com')
    const count = Math.min(CASES.length, Number(process.argv[3] ?? CASES.length))
    for (const [index, requirement] of CASES.slice(0, count).entries())
      console.log(await smokeAdvice(app, actor, index, requirement))
    for (const [index, c] of CHAT_CASES.entries()) console.log(await smokeChat(app, actor, index, c))
  } finally {
    await app.close()
  }
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
