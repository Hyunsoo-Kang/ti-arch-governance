import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { AdrCandidates } from '../src/modules/decisions/application/adr-candidates.js'
import { AdrQueries } from '../src/modules/decisions/application/adr-queries.js'
import { AdrRelations } from '../src/modules/decisions/application/adr-relations.js'
import { AdrReview } from '../src/modules/decisions/application/adr-review.js'
import { type AdrDraftChange, AdrWriter } from '../src/modules/decisions/application/adr-writer.js'
import { AdrViews } from '../src/modules/decisions/application/adr-views.js'
import { ReviewWorkflow } from '../src/modules/reviews/application/review-workflow.js'
import { SystemService } from '../src/modules/taxonomy/application/system.service.js'
import { SUBJECT_READER, type SubjectReader } from '../src/modules/users/index.js'
import type { ArchitectArea, Subject } from '../src/shared/authz/index.js'
import { Database } from '../src/shared/prisma/transaction.js'
import { ensureSeedUser, ms } from './seed-user.js'

const USAGE =
  '사용법: seed:decisions demo | seed:decisions perf [ADR 수 1~1000] [시스템 수 1~200] | seed:decisions cardx'

const CARDX_DECISIONS = [
  {
    area: 'AA',
    user: ['han-aa', '한AA', '0002'],
    title: '카드 정산의 승인·취소 책임 분리',
    context: '중복 취소 요청과 승인 후 부분 취소가 정산 금액에 중복 반영되지 않아야 한다.',
    drivers: ['승인·취소 상태 전이 일관성', '정산 재처리 독립성'],
    options: ['승인 서비스에서 정산까지 처리', '승인·취소를 기록하고 정산 서비스에서 집계'],
    rationale:
      '승인 서비스가 유효한 상태 전이를 결정하고 정산 서비스가 확정 거래만 집계하면 책임과 재처리 범위가 명확해진다.',
  },
  {
    area: 'TA',
    user: ['kim-ta', '김TA', '0001'],
    title: '카드 승인·취소 이벤트의 아웃박스 전달',
    context: '정산 서비스가 중단된 동안에도 승인·취소를 접수하고 복구 후 전달해야 한다.',
    drivers: ['승인 API 가용성', '누락 없는 재전송'],
    options: ['정산 API 동기 호출', '트랜잭션 아웃박스로 비동기 전달'],
    rationale:
      '거래 변경과 발행 대상을 함께 저장하고 이벤트 ID로 중복을 제거하면 장애 후 안전하게 재전송할 수 있다.',
  },
  {
    area: 'DA',
    user: ['cardx-da', '카드정산 DA', '0029'],
    title: '카드 정산 원장의 거래·조정 이력 보존',
    context: '마감 이후 취소와 금액 정정이 발생해도 원거래부터 최종 입금까지 대사할 수 있어야 한다.',
    drivers: ['마감 금액 재현', '원거래와 조정 기록 추적'],
    options: ['원거래 금액을 최신 값으로 덮어쓰기', '원거래를 보존하고 조정 내역을 별도 기록'],
    rationale:
      '조정 행에 원거래 키와 반영일을 저장하면 마감 결과를 재현하고 차이를 거래 단위로 추적할 수 있다.',
  },
] as const satisfies readonly {
  area: ArchitectArea
  user: readonly [string, string, string]
  title: string
  context: string
  drivers: readonly string[]
  options: readonly [string, string]
  rationale: string
}[]

async function seedCardx(database: Database, writer: AdrWriter, subjects: SubjectReader): Promise<void> {
  const scope = { kind: 'divisions', codes: ['FIN'] } as const
  const results = await database.transaction(async () => {
    const db = database.client
    const project = await db.project.findFirstOrThrow({
      where: { code: 'CARDX', division: { code: 'FIN' } },
    })
    const entries = []
    for (const fixture of CARDX_DECISIONS) {
      const existing = await db.artifact.findFirst({
        where: {
          type: 'ADR',
          projectId: project.id,
          searchTitle: fixture.title,
          adr: { architectArea: fixture.area },
        },
        select: { code: true },
      })
      if (existing) {
        entries.push([fixture.area, existing.code])
        continue
      }
      const [key, name, last4] = fixture.user
      const id = await ensureSeedUser(db, key, name, { role: 'architect', area: fixture.area }, 'FIN', last4)
      const actor = await subjects.load(id)
      if (!actor) throw new Error('카드 정산 시험 사용자를 읽지 못했다')
      const changeScope: AdrDraftChange['scope'] = { kind: scope.kind, codes: [...scope.codes] }
      const { code } = await writer.create(actor, {
        area: fixture.area,
        title: fixture.title,
        scope: changeScope,
        projectCode: 'FIN/CARDX',
      })
      const version = await db.artifactVersion.findFirstOrThrow({
        where: { artifact: { code }, versionNo: 1 },
      })
      await writer.saveDraft(actor, code, 1, `"${version.version}"`, {
        title: fixture.title,
        scope: changeScope,
        context: fixture.context,
        drivers: [...fixture.drivers],
        options: fixture.options.map((name) => ({ name, description: '', pros: [], cons: [] })),
        decision: { optionKey: 'index:1', rationale: fixture.rationale },
        consequences: { positive: [], negative: [], risks: [] },
        technologyIds: [],
        systemIds: [],
        grounds: [],
        supersedes: [],
      })
      entries.push([fixture.area, code])
    }
    return entries
  })
  for (const [area, code] of results) console.log(`FIN/CARDX ${area}: ${code}`)
}

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const [mode = 'demo', a, b] = process.argv.slice(2)
  if (mode !== 'demo' && mode !== 'perf' && mode !== 'cardx') throw new Error(USAGE)
  if (mode === 'cardx') {
    const target = new URL(process.env['DATABASE_URL'] ?? '')
    if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) || target.pathname !== '/tig_demo_029')
      throw new Error('cardx 시드는 로컬 tig_demo_029에서만 실행할 수 있습니다')
  }
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] })
  try {
    const database = app.get(Database, { strict: false })
    const db = database.client
    const subjects = app.get<SubjectReader>(SUBJECT_READER, { strict: false })
    const writer = app.get(AdrWriter, { strict: false })
    if (mode === 'cardx') {
      await seedCardx(database, writer, subjects)
      return
    }
    const load = async (id: string): Promise<Subject> => {
      const subject = await subjects.load(id)
      if (!subject) throw new Error('시험 사용자를 읽지 못했다')
      return subject
    }
    const review = app.get(AdrReview, { strict: false })
    const views = app.get(AdrViews, { strict: false })
    const queries = app.get(AdrQueries, { strict: false })
    const candidatesOf = app.get(AdrCandidates, { strict: false })
    const relations = app.get(AdrRelations, { strict: false })
    const workflow = app.get(ReviewWorkflow, { strict: false })
    const systems = app.get(SystemService, { strict: false })

    const fin1 = await load(
      await ensureSeedUser(db, 'kim-ta', '김TA', { role: 'architect', area: 'TA' }, 'FIN', '0001'),
    )
    const fin2 = await load(
      await ensureSeedUser(db, 'seo-ta', '서TA', { role: 'architect', area: 'TA' }, 'FIN', '0004'),
    )
    await ensureSeedUser(db, 'common-ta1', '공통TA1', { role: 'architect', area: 'TA' }, 'COMMON', '0101')
    await ensureSeedUser(db, 'common-ta2', '공통TA2', { role: 'architect', area: 'TA' }, 'COMMON', '0102')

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
      const candidates = await candidatesOf.grounds(fin1, grounded, 1, undefined, undefined)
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
      await timed('관계 보기(사슬 끝)', () => relations.graph(fin1, chain))
      await timed('타임라인(기술)', () =>
        relations.timeline(fin1, { technologyId: techId(names[0] ?? 'Java') }),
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
