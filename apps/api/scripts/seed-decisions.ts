import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { AdrQueries } from '../src/modules/decisions/application/adr-queries.js'
import { AdrReview } from '../src/modules/decisions/application/adr-review.js'
import { type AdrDraftChange, AdrWriter } from '../src/modules/decisions/application/adr-writer.js'
import { AdrViews } from '../src/modules/decisions/application/adr-views.js'
import { ReviewWorkflow } from '../src/modules/reviews/application/review-workflow.js'
import { SystemService } from '../src/modules/taxonomy/application/system.service.js'
import { SUBJECT_READER, type SubjectReader } from '../src/modules/users/index.js'
import type { ArchitectArea, DivisionCode, Subject } from '../src/shared/authz/index.js'
import { PiiCipher } from '../src/shared/crypto/pii-cipher.js'
import { Database } from '../src/shared/prisma/transaction.js'

const USAGE = '사용법: seed:decisions demo | seed:decisions perf [ADR 수 1~1000] [시스템 수 1~200]'

type Db = Database['client']

/** 시험 아키텍트를 만들거나 읽는다(seed:baselines와 같은 이메일 규칙) */
async function ensureUser(
  db: Db,
  key: string,
  name: string,
  area: ArchitectArea,
  division: DivisionCode,
  last4: string,
) {
  const email = `seed-${key}@example.com`
  const team = await db.team.findUniqueOrThrow({ where: { code: 'DTI' } })
  const cipher = new PiiCipher(process.env['PII_ENCRYPTION_KEY'] ?? '')
  const user = await db.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name,
      jobTitle: '시험',
      teamId: team.id,
      phoneCipher: cipher.encrypt(`+8210001${last4}`),
      phoneLast4: last4,
    },
  })
  const divisionId = (await db.division.findUniqueOrThrow({ where: { code: division } })).id
  const where = {
    userId: user.id,
    role: 'architect' as const,
    architectArea: area,
    divisionId,
    revokedAt: null,
  }
  if (!(await db.roleAssignment.findFirst({ where })))
    await db.roleAssignment.create({ data: { ...where, revokedAt: undefined, grantedBy: user.id } })
  return user.id
}

const ms = (started: number) => `${Date.now() - started}ms`

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const [mode = 'demo', a, b] = process.argv.slice(2)
  if (mode !== 'demo' && mode !== 'perf') throw new Error(USAGE)
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] })
  try {
    const db = app.get(Database, { strict: false }).client
    const subjects = app.get<SubjectReader>(SUBJECT_READER, { strict: false })
    const load = async (id: string): Promise<Subject> => {
      const subject = await subjects.load(id)
      if (!subject) throw new Error('시험 사용자를 읽지 못했다')
      return subject
    }
    const writer = app.get(AdrWriter, { strict: false })
    const review = app.get(AdrReview, { strict: false })
    const views = app.get(AdrViews, { strict: false })
    const queries = app.get(AdrQueries, { strict: false })
    const workflow = app.get(ReviewWorkflow, { strict: false })
    const systems = app.get(SystemService, { strict: false })

    const fin1 = await load(await ensureUser(db, 'kim-ta', '김TA', 'TA', 'FIN', '0001'))
    const fin2 = await load(await ensureUser(db, 'seo-ta', '서TA', 'TA', 'FIN', '0004'))
    await ensureUser(db, 'common-ta1', '공통TA1', 'TA', 'COMMON', '0101')
    await ensureUser(db, 'common-ta2', '공통TA2', 'TA', 'COMMON', '0102')

    const techs = new Map(
      (await db.technology.findMany({ where: { mergedIntoId: null } })).map((t) => [t.name, t]),
    )
    if (techs.size === 0) throw new Error('먼저 pnpm --filter api seed 로 기술 목록을 넣으세요')
    const techId = (name: string) => {
      const tech = techs.get(name)
      if (!tech) throw new Error(`기술 없음: ${name}`)
      return tech.id
    }
    const system = async (name: string) => {
      const found = await db.system.findFirst({ where: { name, mergedIntoId: null } })
      return found?.id ?? (await systems.create(fin1, { name, divisionCode: 'FIN' })).id
    }

    const body = (title: string, patch: Partial<AdrDraftChange> = {}): AdrDraftChange => ({
      title,
      scope: { kind: 'divisions', codes: ['FIN'] },
      context: `${title} — 배경 설명`,
      drivers: ['처리량', '장애 격리'],
      options: [
        { name: '대안 A', description: '', pros: ['단순함'], cons: [] },
        { name: '대안 B', description: '', pros: [], cons: ['운영 부담'] },
      ],
      decision: { optionKey: 'index:0', rationale: '동인을 모두 만족한다' },
      consequences: { positive: ['독립 배포'], negative: [], risks: [] },
      technologyIds: [],
      systemIds: [],
      grounds: [],
      supersedes: [],
      ...patch,
    })
    const lockOf = async (code: string, versionNo: number) =>
      `"${(await db.artifactVersion.findFirstOrThrow({ where: { artifact: { code }, versionNo } })).version}"`
    /** 기준선 검토자 요건이 있으면 그 요건을 채우는 후보도 검토자로 넣는다 */
    const approve = async (code: string, versionNo: number, exceptionReason?: string) => {
      const candidates = await workflow.candidates('ADR', fin1, code, versionNo)
      const view = await views.version(fin1, code, versionNo)
      const needed = new Set(view.conformance.map((c) => `${c.citation.split('@')[0]} — ${c.requirement}`))
      const reviewers = [fin2.userId]
      for (const label of needed) {
        const meets = candidates.find((c) => c.meets.includes(label))
        if (meets && !reviewers.includes(meets.userId)) reviewers.push(meets.userId)
      }
      await review.request(
        fin1,
        code,
        versionNo,
        undefined,
        reviewers,
        needed.size > 0 ? exceptionReason : undefined,
      )
      for (const id of reviewers)
        await review.decide(await load(id), code, versionNo, {
          decision: 'approve',
          acknowledgeUnresolved: true,
        })
    }
    const publish = async (title: string, patch: Partial<AdrDraftChange> = {}, exceptionReason?: string) => {
      const { code } = await writer.create(fin1, {
        area: 'TA',
        title,
        scope: { kind: 'divisions', codes: ['FIN'] },
      })
      await writer.saveDraft(fin1, code, 1, await lockOf(code, 1), body(title, patch))
      await approve(code, 1, exceptionReason)
      return code
    }
    /** code를 대체하는 새 ADR을 만들어 승인한다 */
    const supersede = async (code: string, title: string) => {
      const { code: next } = await writer.supersedeDraft(fin1, code)
      const current = await views.version(fin1, next, 1)
      await writer.saveDraft(
        fin1,
        next,
        1,
        await lockOf(next, 1),
        body(title, {
          technologyIds: current.technologies.map((t) => t.id),
          systemIds: current.systems.map((s) => s.id),
          supersedes: [code],
        }),
      )
      await approve(next, 1)
      return next
    }

    if (mode === 'perf') {
      const count = Number(a ?? '1000')
      const systemCount = Number(b ?? '200')
      if (!Number.isInteger(count) || count < 1 || count > 1000 || !Number.isInteger(systemCount))
        throw new Error(USAGE)
      if (systemCount < 1 || systemCount > 200) throw new Error(USAGE)
      const started = Date.now()
      const systemIds: string[] = []
      for (let i = 0; i < systemCount; i++) systemIds.push(await system(`성능 시스템 ${i + 1}`))
      const names = [...techs.keys()]
      let last = ''
      for (let i = 0; i < count; i++)
        last = await publish(
          `성능 결정 ${i + 1}`,
          {
            technologyIds: [techId(names[i % names.length] ?? 'Java')],
            systemIds: [systemIds[i % systemIds.length] ?? ''],
          },
          '성능 시험용 기준선 예외 사유입니다',
        )
      // 대체 사슬 10단계
      let chain = last
      for (let i = 0; i < 10; i++) chain = await supersede(chain, `성능 대체 ${i + 1}`)
      // 근거 20개짜리 ADR
      const { code: grounded } = await writer.create(fin1, {
        area: 'TA',
        title: '성능 근거 20개',
        scope: { kind: 'divisions', codes: ['FIN'] },
      })
      const candidates = await queries.groundsCandidates(fin1, grounded, 1, undefined, undefined)
      const citations = candidates.flatMap((c) =>
        c.kind === 'principle' ? [c.citation] : c.items.map((i) => i.citation),
      )
      await writer.saveDraft(
        fin1,
        grounded,
        1,
        await lockOf(grounded, 1),
        body('성능 근거 20개', { grounds: citations.slice(0, 20) }),
      )
      process.stdout.write(
        `승인 ADR ${count}건·시스템 ${systemCount}개·대체 사슬 10단계·근거 ${Math.min(20, citations.length)}개 (${ms(started)})\n`,
      )

      // 성능 확인(SC-003 목록 필터·검색 2초, SC-006 관계 보기 3초)
      const timed = async (label: string, run: () => Promise<unknown>) => {
        const t = Date.now()
        await run()
        process.stdout.write(`${label}: ${ms(t)}\n`)
      }
      const base = { page: 1, limit: 20, includeRetired: false }
      await timed('목록(첫 페이지)', () => queries.search(fin1, base))
      await timed('목록 검색 "성능 결정 9"', () => queries.search(fin1, { ...base, q: '성능 결정 9' }))
      await timed('목록 기술 필터', () =>
        queries.search(fin1, { ...base, technologyId: techId(names[0] ?? 'Java') }),
      )
      await timed('목록 시스템 필터', () => queries.search(fin1, { ...base, systemId: systemIds[0] }))
      await timed('관계 보기(사슬 끝)', () => queries.graph(fin1, chain))
      await timed('타임라인(기술)', () =>
        queries.timeline(fin1, { technologyId: techId(names[0] ?? 'Java') }),
      )
      return
    }

    // demo: 시스템 3개, 대체 사슬 A←B←C, 기준선 예외 ADR
    const order = await system('주문 플랫폼')
    const settle = await system('정산 시스템')
    const portal = await system('고객 포털')
    const kafka = techId('Apache Kafka')
    const first = await publish('주문 이벤트는 REST 동기 호출로 전달한다', {
      technologyIds: [kafka],
      systemIds: [order],
    })
    const second = await supersede(first, '주문 이벤트는 Kafka로 전달한다')
    const third = await supersede(second, '주문 이벤트는 Kafka + 아웃박스로 전달한다')
    const exception = await publish(
      '정산 배치는 기존 CentOS 런타임을 한시 유지한다',
      { technologyIds: [techId('CentOS')], systemIds: [settle] },
      '정산 라이브러리 교체 전까지 한시 사용한다(2027년 상반기 이전 예정)',
    )
    const portalAdr = await publish('고객 포털 프런트엔드는 React로 만든다', {
      technologyIds: [techId('React')],
      systemIds: [portal],
    })
    process.stdout.write(
      `대체 사슬 ${first} ← ${second} ← ${third}, 기준선 예외 ${exception}, 포털 ${portalAdr}\n`,
    )
  } finally {
    await app.close()
  }
}

void main().catch((error: unknown) => {
  process.stderr.write(
    `${error instanceof Error ? (process.env['DEBUG'] ? (error.stack ?? error.message) : error.message) : String(error)}\n`,
  )
  process.exitCode = 1
})
