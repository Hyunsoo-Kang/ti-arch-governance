import { NestFactory } from '@nestjs/core'
import { PrismaPg } from '@prisma/adapter-pg'
import { AppModule } from '../src/app.module.js'
import { PrismaClient } from '../src/generated/prisma/client.js'
import { FindingsService } from '../src/modules/gate-reviews/application/findings.service.js'
import { RevReview } from '../src/modules/gate-reviews/application/review-profile.js'
import { ReviewQueries } from '../src/modules/gate-reviews/application/review-queries.js'
import { ReviewViews } from '../src/modules/gate-reviews/application/review-views.js'
import { ReviewWriter } from '../src/modules/gate-reviews/application/review-writer.js'
import { SystemService } from '../src/modules/taxonomy/application/system.service.js'
import { SUBJECT_READER, type SubjectReader } from '../src/modules/users/index.js'
import type { ArchitectArea, DivisionCode, Subject } from '../src/shared/authz/index.js'
import { PiiCipher } from '../src/shared/crypto/pii-cipher.js'
import { Database } from '../src/shared/prisma/transaction.js'

/**
 * 리뷰 기준 데이터 시드(005 research R15). 게이트가 하나도 없을 때만 기본 게이트 3개와 게이트별 체크리스트·결재선 틀 v1을 넣는다
 * (멱등). 운영에는 사용자가 직접 실행한다.
 * demo: 시스템 3개의 회차·게이트별 리뷰(통과·조건부 통과·결재 중·반려·작성 중)와 지적사항.
 * perf: 리뷰 1,000·시스템 200·지적사항 5,000을 서비스 계층으로 적재하고 목록·게이트 현황 시간을 잰다(SC-003).
 */

const USAGE =
  '사용법: seed:reviews | seed:reviews demo | seed:reviews perf [리뷰 수 1~1000] [시스템 수 1~200] (지적사항 = 리뷰 수 × 5)'

type Item = { question: string; required: boolean; evidenceRequired: boolean; guide?: string }

const LINE = [
  { order: 1, name: 'TA 검토', area: 'TA' },
  { order: 2, name: '최종 승인', area: null },
] as const

const GATES: { name: string; description: string; items: Item[] }[] = [
  {
    name: '착수',
    description: '사업 목표·범위와 적용할 원칙·기준선을 확인한다',
    items: [
      {
        question: '사업 목표와 아키텍처 범위(대상 시스템·연계 시스템)를 정의했나요?',
        required: true,
        evidenceRequired: false,
      },
      { question: '적용할 전사·부문 아키텍처 원칙을 확인했나요?', required: true, evidenceRequired: false },
      {
        question: '주요 기술 선택이 기술 기준표(기준선)와 맞나요?',
        required: true,
        evidenceRequired: true,
        guide: '금지·퇴출 예정 기술을 쓰려면 근거 ADR을 첨부합니다',
      },
      { question: '가용성·성능·보안 같은 비기능 목표를 정했나요?', required: true, evidenceRequired: false },
      { question: '결정 기록(ADR)으로 남길 주요 결정을 정했나요?', required: false, evidenceRequired: false },
    ],
  },
  {
    name: '설계',
    description: '아키텍처 구성·연계·데이터·보안 설계를 점검한다',
    items: [
      { question: '논리·물리 아키텍처 구성도를 작성했나요?', required: true, evidenceRequired: true },
      {
        question: '연계 방식(API·이벤트·배치)과 인터페이스 명세가 있나요?',
        required: true,
        evidenceRequired: true,
      },
      {
        question: '데이터 모델·데이터 흐름과 개인정보 처리 방식을 정의했나요?',
        required: true,
        evidenceRequired: false,
      },
      {
        question: '인증·인가·암호화·로그 등 보안 설계를 검토했나요?',
        required: true,
        evidenceRequired: false,
      },
      {
        question: '사용 기술이 기준선에서 금지·퇴출 예정이 아닌가요?',
        required: true,
        evidenceRequired: false,
      },
      { question: '주요 설계 결정이 ADR로 승인되었나요?', required: false, evidenceRequired: true },
    ],
  },
  {
    name: '오픈 전',
    description: '운영 준비(성능·복구·보안 점검·모니터링)를 확인한다',
    items: [
      { question: '성능·부하 시험 결과가 목표를 충족하나요?', required: true, evidenceRequired: true },
      { question: '장애 대응·백업·복구 절차를 점검했나요?', required: true, evidenceRequired: true },
      { question: '보안 취약점 점검 결과 조치가 끝났나요?', required: true, evidenceRequired: true },
      { question: '운영 모니터링과 알림을 구성했나요?', required: true, evidenceRequired: false },
      { question: '설계 리뷰 지적사항이 모두 종결되었나요?', required: true, evidenceRequired: false },
    ],
  },
]

async function seedBase(db: PrismaClient): Promise<void> {
  if ((await db.reviewGate.count()) > 0) {
    console.log('게이트가 이미 있어 기본 게이트를 넣지 않았습니다')
    return
  }
  const admin = await db.roleAssignment.findFirst({ where: { role: 'admin', revokedAt: null } })
  if (!admin) throw new Error('관리자 계정이 먼저 있어야 합니다')
  await db.$transaction(async (tx) => {
    for (const [index, gate] of GATES.entries()) {
      const row = await tx.reviewGate.create({
        data: {
          name: gate.name,
          description: gate.description,
          sortOrder: index + 1,
          nextItemNo: gate.items.length + 1,
        },
      })
      await tx.reviewChecklistVersion.create({
        data: {
          gateId: row.id,
          versionNo: 1,
          createdBy: admin.userId,
          items: gate.items.map((item, i) => ({
            no: i + 1,
            guide: item.guide ?? null,
            grounds: [],
            ...item,
          })),
        },
      })
      await tx.reviewApprovalLineVersion.create({
        data: { gateId: row.id, versionNo: 1, createdBy: admin.userId, stages: LINE.map((s) => ({ ...s })) },
      })
      await tx.auditEntry.create({
        data: {
          action: 'review_gate.seeded',
          targetType: 'review_gate',
          targetId: row.id,
          after: { name: gate.name, items: gate.items.length },
          actorId: admin.userId,
          traceId: 'seed',
        },
      })
    }
  })
  console.log(`기본 게이트 ${GATES.length}개를 넣었습니다: ${GATES.map((g) => g.name).join(' → ')}`)
}

type Db = Database['client']
type Role = { role: 'architect'; area: ArchitectArea } | { role: 'delivery' | 'sales' }
type Severity = 'high' | 'medium' | 'low'

/** 시험 사용자를 만들거나 읽는다(seed:baselines·seed:decisions와 같은 이메일 규칙) */
async function ensureUser(
  db: Db,
  key: string,
  name: string,
  grant: Role,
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
    role: grant.role,
    architectArea: grant.role === 'architect' ? grant.area : null,
    divisionId,
    revokedAt: null,
  }
  if (!(await db.roleAssignment.findFirst({ where })))
    await db.roleAssignment.create({ data: { ...where, revokedAt: undefined, grantedBy: user.id } })
  return user.id
}

const ms = (started: number) => `${Date.now() - started}ms`

async function seedScenarios(mode: 'demo' | 'perf', a: string | undefined, b: string | undefined) {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] })
  try {
    const db = app.get(Database, { strict: false }).client
    const subjects = app.get<SubjectReader>(SUBJECT_READER, { strict: false })
    const load = async (id: string): Promise<Subject> => {
      const subject = await subjects.load(id)
      if (!subject) throw new Error('시험 사용자를 읽지 못했다')
      return subject
    }
    const writer = app.get(ReviewWriter, { strict: false })
    const review = app.get(RevReview, { strict: false })
    const views = app.get(ReviewViews, { strict: false })
    const queries = app.get(ReviewQueries, { strict: false })
    const findings = app.get(FindingsService, { strict: false })
    const systems = app.get(SystemService, { strict: false })

    const ta = await load(
      await ensureUser(db, 'kim-ta', '김TA', { role: 'architect', area: 'TA' }, 'FIN', '0001'),
    )
    const aa = await load(
      await ensureUser(db, 'han-aa', '한AA', { role: 'architect', area: 'AA' }, 'FIN', '0201'),
    )
    const delivery = await load(
      await ensureUser(db, 'park-delivery', '박수행', { role: 'delivery' }, 'FIN', '0202'),
    )
    await ensureUser(db, 'lee-sales', '이영업', { role: 'sales' }, 'FIN', '0203')

    const gates = await db.reviewGate.findMany({ where: { active: true }, orderBy: { sortOrder: 'asc' } })
    if (gates.length === 0) throw new Error('게이트가 없습니다. 먼저 seed:reviews 로 기본 게이트를 넣으세요')

    const system = async (name: string) => {
      const found = await db.system.findFirst({ where: { name, mergedIntoId: null } })
      return found?.id ?? (await systems.create(ta, { name, divisionCode: 'FIN' })).id
    }
    const cycles = new Map<string, string>()
    /** (시스템, 회차 이름)마다 회차를 하나 만들고 다시 쓴다 */
    const create = async (systemId: string, cycleName: string, gateIndex: number) => {
      const gate = gates[gateIndex % gates.length]
      if (!gate) throw new Error('게이트 없음')
      const key = `${systemId}:${cycleName}`
      const cycleId = cycles.get(key)
      const { code } = await writer.create(delivery, {
        systemId,
        gateId: gate.id,
        ...(cycleId ? { cycleId } : { newCycle: { name: cycleName } }),
      })
      if (!cycleId) {
        const row = await db.review.findFirstOrThrow({ where: { artifact: { code } } })
        cycles.set(key, row.cycleId)
      }
      return code
    }
    const fill = async (code: string, summary: string) => {
      const v = await views.versionView(delivery, code, 1)
      await writer.saveDraft(delivery, code, 1, v.etag, {
        title: v.title,
        summary,
        technologyIds: [],
        links: [{ name: '설계서', url: 'https://wiki.example.com/design' }],
        answers: v.checklist.items.map((i) => ({
          itemNo: i.no,
          answer: 'met',
          note: '',
          evidence: i.evidenceRequired ? [{ name: '증빙', url: 'https://wiki.example.com/evidence' }] : [],
        })),
        grounds: [],
      })
    }
    const request = (code: string) =>
      review.request(delivery, code, 1, undefined, [
        { order: 1, userId: ta.userId },
        { order: 2, userId: aa.userId },
      ])
    const approve = (by: Subject, code: string, result?: 'pass' | 'conditional') =>
      review.decide(by, code, 1, {
        decision: 'approve',
        acknowledgeUnresolved: true,
        ...(result ? { extra: result } : {}),
      })
    const finding = (
      code: string,
      by: Subject,
      title: string,
      severity: Severity,
      dueOn: string | null = null,
    ) =>
      findings.create(by, code, {
        title,
        body: `${title} — 근거와 조치 방향을 적습니다.`,
        severity,
        assigneeId: delivery.userId,
        dueOn,
        grounds: [],
        checklistItemNos: [1],
      })

    if (mode === 'perf') {
      const count = Number(a ?? '1000')
      const systemCount = Number(b ?? '200')
      if (!Number.isInteger(count) || count < 1 || count > 1000) throw new Error(USAGE)
      if (!Number.isInteger(systemCount) || systemCount < 1 || systemCount > 200) throw new Error(USAGE)
      const started = Date.now()
      const systemIds: string[] = []
      for (let i = 0; i < systemCount; i++) systemIds.push(await system(`리뷰 성능 시스템 ${i + 1}`))
      // 회차마다 게이트를 순서대로 진행한다(앞 게이트가 통과해야 다음 게이트를 요청할 수 있음, FR-008).
      // 10건 중 1건은 작성 중, 2건은 결재 중으로 두고 그 회차를 멈춘다. 나머지는 승인(지적이 있으면 조건부 통과).
      // 다시 실행하면 이미 있는 리뷰는 세고 지나간다(중간에 멈춘 적재를 이어서 채움).
      const severities: Severity[] = ['high', 'medium', 'low', 'medium', 'low', 'low']
      const findingTarget = count * 5
      let findingCount = await db.reviewFinding.count({
        where: { review: { system: { name: { startsWith: '리뷰 성능 시스템 ' } } } },
      })
      let made = 0
      let created = 0
      outer: for (let round = 1; ; round++) {
        const cycleName = `성능 ${round}차`
        for (const systemId of systemIds) {
          for (const [gateIndex, gate] of gates.entries()) {
            if (made >= count) break outer
            const existing = await db.review.findFirst({
              where: { cycle: { systemId, name: cycleName }, gateId: gate.id, discardedAt: null },
            })
            if (existing) {
              made++
              if (!cycles.has(`${systemId}:${cycleName}`))
                cycles.set(`${systemId}:${cycleName}`, existing.cycleId)
              if (existing.result === null) break
              continue
            }
            const code = await create(systemId, cycleName, gateIndex)
            made++
            created++
            await fill(code, `성능 리뷰 ${made} 설계 요약`)
            const plan = made % 10
            if (plan === 0) break
            await request(code)
            let opened = 0
            for (let n = 0; n < 6 && findingCount < findingTarget; n++, findingCount++, opened++)
              await finding(code, ta, `성능 지적 ${made}-${n + 1}`, severities[n] ?? 'low')
            if (plan === 1 || plan === 2) break
            await approve(ta, code)
            await approve(aa, code, opened > 0 ? 'conditional' : 'pass')
            if (made % 100 === 0) process.stdout.write(`… ${made}/${count} (${ms(started)})\n`)
          }
        }
      }
      process.stdout.write(
        `리뷰 ${made}건(이번에 ${created}건)·시스템 ${systemCount}개·지적사항 ${findingCount}건 (${ms(started)})\n`,
      )

      // 성능 확인(SC-003: 목록 필터·검색과 시스템 게이트 현황 2초)
      const timed = async (label: string, run: () => Promise<unknown>) => {
        const t = Date.now()
        await run()
        process.stdout.write(`${label}: ${ms(t)}\n`)
      }
      const base = { page: 1, limit: 20 }
      const sales = await load(await ensureUser(db, 'lee-sales', '이영업', { role: 'sales' }, 'FIN', '0203'))
      const firstCycle = cycles.get(`${systemIds[0] ?? ''}:성능 1차`) ?? ''
      await timed('목록(첫 페이지)', () => queries.search(ta, base))
      await timed('목록 검색 "리뷰 성능 시스템 17"', () =>
        queries.search(ta, { ...base, q: '리뷰 성능 시스템 17' }),
      )
      await timed('목록 상태 필터(결재 중)', () => queries.search(ta, { ...base, status: 'in_review' }))
      await timed('목록 열린 지적사항 필터', () => queries.search(ta, { ...base, openFindings: true }))
      await timed('목록 시스템 필터', () => queries.search(ta, { ...base, systemId: systemIds[0] }))
      await timed('목록(영업, 진행만)', () => queries.search(sales, base))
      await timed('시스템 게이트 현황', () => views.gateStatus(ta, firstCycle))
      await timed('시스템 게이트 현황(영업)', () => views.gateStatus(sales, firstCycle))
      return
    }

    // demo: 주문 플랫폼(착수 통과·설계 조건부 통과·오픈 전 작성 중), 정산 시스템(착수 결재 중·높음 지적), 고객 포털(착수 반려)
    const order = await system('주문 플랫폼')
    const settle = await system('정산 시스템')
    const portal = await system('고객 포털')
    const cycle = '2027 1차'
    const already = await db.reviewCycle.findFirst({ where: { systemId: order, name: cycle } })
    if (already) {
      process.stdout.write(`시연 데이터가 이미 있습니다(주문 플랫폼 · ${cycle})\n`)
      return
    }

    const kickoff = await create(order, cycle, 0)
    await fill(kickoff, '주문 이벤트를 **Kafka**로 흘리고, 결제·배송은 이벤트 구독으로 분리한다.')
    await request(kickoff)
    await approve(ta, kickoff)
    await approve(aa, kickoff, 'pass')

    const design = await create(order, cycle, 1)
    await fill(design, '주문 서비스는 아웃박스로 이벤트를 발행하고, 조회는 CQRS 읽기 모델로 분리한다.')
    await request(design)
    const resolved = await finding(design, ta, '아웃박스 정리 주기가 정의되지 않았음', 'medium', '2027-02-28')
    await finding(design, ta, '읽기 모델 재구축 절차 문서 보완', 'low', '2027-03-15')
    await approve(ta, design)
    await finding(design, aa, '주문 취소 보상 트랜잭션 흐름 명확화', 'medium', '2027-03-31')
    await approve(aa, design, 'conditional')
    if (!resolved) throw new Error('지적사항을 만들지 못했다')
    await findings.transition(delivery, design, resolved.no, {
      action: 'resolve',
      note: '발행 완료 행은 7일 뒤 정리하도록 배치를 추가했습니다',
      evidence: [{ name: '배치 PR', url: 'https://git.example.com/order/pull/42' }],
    })

    const launch = await create(order, cycle, 2)
    await fill(launch, '오픈 전 점검 — 성능 시험 진행 중')

    const settleKickoff = await create(settle, cycle, 0)
    await fill(settleKickoff, '정산 배치를 일 단위에서 시간 단위로 바꾸고, CentOS 런타임은 한시 유지한다.')
    await request(settleKickoff)
    await finding(settleKickoff, ta, 'CentOS 런타임 퇴출 계획 없음', 'high', '2027-01-31')
    await approve(ta, settleKickoff)

    const portalKickoff = await create(portal, cycle, 0)
    await fill(portalKickoff, '고객 포털 프런트엔드를 React로 다시 만든다.')
    await request(portalKickoff)
    await review.decide(ta, portalKickoff, 1, {
      decision: 'reject',
      comment: '비기능 목표(가용성·성능)가 비어 있어 다시 작성이 필요합니다',
      acknowledgeUnresolved: true,
    })

    process.stdout.write(
      [
        `주문 플랫폼: ${kickoff} 통과 · ${design} 조건부 통과(지적 3, 1건 조치함) · ${launch} 작성 중`,
        `정산 시스템: ${settleKickoff} 결재 중(2단계, 높음 지적 1)`,
        `고객 포털: ${portalKickoff} 반려`,
        '계정: seed-park-delivery(수행) · seed-kim-ta(TA) · seed-han-aa(AA) · seed-lee-sales(영업) @example.com',
      ].join('\n') + '\n',
    )
  } finally {
    await app.close()
  }
}

async function main(): Promise<void> {
  const [mode = 'base', a, b] = process.argv.slice(2)
  if (mode !== 'base' && mode !== 'demo' && mode !== 'perf') throw new Error(USAGE)
  if (mode !== 'base' && process.env['NODE_ENV'] === 'production')
    throw new Error('production에서는 demo·perf를 쓸 수 없다')
  const url = process.env['MIGRATION_DATABASE_URL'] ?? process.env['DATABASE_URL']
  if (!url) throw new Error('DATABASE_URL이 필요합니다')
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) })
  try {
    await seedBase(db)
  } finally {
    await db.$disconnect()
  }
  if (mode !== 'base') await seedScenarios(mode, a, b)
}

void main().catch((error: unknown) => {
  process.stderr.write(
    `${error instanceof Error ? (process.env['DEBUG'] ? (error.stack ?? error.message) : error.message) : String(error)}\n`,
  )
  process.exitCode = 1
})
