import { NestFactory } from '@nestjs/core'
import { PrismaPg } from '@prisma/adapter-pg'
import { AppModule } from '../src/app.module.js'
import { PrismaClient } from '../src/generated/prisma/client.js'
import { ActionsService } from '../src/modules/compliance/application/actions.service.js'
import { AssessmentQueries } from '../src/modules/compliance/application/assessment-queries.js'
import { AssessmentViews } from '../src/modules/compliance/application/assessment-views.js'
import { AssessmentWriter } from '../src/modules/compliance/application/assessment-writer.js'
import { CampaignsService } from '../src/modules/compliance/application/campaigns.service.js'
import { ComplianceReview } from '../src/modules/compliance/application/compliance-profile.js'
import { ComplianceDashboard } from '../src/modules/compliance/application/dashboard.js'
import { SystemService } from '../src/modules/taxonomy/application/system.service.js'
import { SUBJECT_READER, type SubjectReader } from '../src/modules/users/index.js'
import type { ArchitectArea, DivisionCode, Subject } from '../src/shared/authz/index.js'
import { PiiCipher } from '../src/shared/crypto/pii-cipher.js'
import { Database } from '../src/shared/prisma/transaction.js'

/**
 * 컴플라이언스 기준 데이터 시드(006 research C22, FR-004). 평가표가 하나도 없을 때만 예시 평가표 "운영 시스템 정기 점검"
 * 10항목과 결재선 틀(1단계 TA, 2단계 영역 무관) v1을 넣는다(멱등). 근거는 승인된 원칙·기준선이 있으면 인용하고, 없으면 비운다.
 * 운영에는 사용자가 직접 실행한다.
 * demo: 회차 1개, 시스템 3개 평가(준수·부분 준수·미준수), 예외·시정 조치.
 * perf: 평가 3,000·시스템 200·회차 20을 서비스 계층으로 적재하고 목록·현황판 시간을 잰다(SC-003). 운영에서는 거부한다.
 */

const USAGE =
  '사용법: seed:compliance | seed:compliance demo | seed:compliance perf [평가 수 1~3000] [시스템 수 1~200] [회차 수 1~20]'

type Item = {
  question: string
  required: boolean
  evidenceRequired: boolean
  guide?: string
  area: 'AA' | 'TA' | 'DA' | null
  ground?: 'principle' | 'baseline'
}

export const TEMPLATE_NAME = '운영 시스템 정기 점검'

export const ITEMS: Item[] = [
  {
    question: '시스템이 전사·부문 아키텍처 원칙을 따르고 있나요?',
    required: true,
    evidenceRequired: false,
    area: 'AA',
    ground: 'principle',
  },
  {
    question: '사용 기술이 기술 기준표(기준선)에서 금지·퇴출 예정이 아닌가요?',
    required: true,
    evidenceRequired: false,
    guide: '사용 기술을 등록하면 기준선 대조 항목이 자동으로 더해집니다',
    area: 'TA',
    ground: 'baseline',
  },
  {
    question: '현행 아키텍처 구성도가 최신으로 관리되나요?',
    required: true,
    evidenceRequired: true,
    area: 'AA',
  },
  {
    question: '주요 아키텍처 결정이 ADR로 기록·승인되어 있나요?',
    required: false,
    evidenceRequired: true,
    area: 'AA',
  },
  {
    question: '인증·인가·암호화·접근 로그 정책이 운영에 적용되어 있나요?',
    required: true,
    evidenceRequired: false,
    area: 'TA',
  },
  {
    question: '가용성·성능 목표와 모니터링·알림이 운영되고 있나요?',
    required: true,
    evidenceRequired: false,
    area: 'TA',
  },
  {
    question: '백업·복구 절차를 정하고 최근 1년 안에 복구 훈련을 했나요?',
    required: true,
    evidenceRequired: true,
    area: 'TA',
  },
  {
    question: '개인정보·중요 데이터의 보관·파기 기준이 지켜지고 있나요?',
    required: true,
    evidenceRequired: false,
    area: 'DA',
  },
  {
    question: '연계 인터페이스 명세가 최신이고 변경 이력이 관리되나요?',
    required: false,
    evidenceRequired: false,
    area: 'DA',
  },
  {
    question: '지난 아키텍처 리뷰 지적사항이 모두 종결되었나요?',
    required: false,
    evidenceRequired: false,
    area: null,
  },
]

const LINE = [
  { order: 1, name: 'TA 검토', area: 'TA' },
  { order: 2, name: '최종 승인', area: null },
] as const

/** 운영에 있는 승인 원칙·기준선 하나(전사 공통 범위 우선) */
async function groundOf(
  db: PrismaClient,
  type: 'PRN' | 'BSL',
): Promise<{ code: string; versionNo: number } | null> {
  const rows = await db.artifact.findMany({
    where: { type, lifecycle: 'active', approvedVersionNo: { not: null } },
    select: {
      code: true,
      approvedVersionNo: true,
      divisions: { select: { division: { select: { code: true } } } },
    },
    orderBy: { code: 'asc' },
  })
  const common = rows.find((r) => r.divisions.some((d) => d.division.code === 'COMMON')) ?? rows[0]
  return common?.approvedVersionNo ? { code: common.code, versionNo: common.approvedVersionNo } : null
}

export async function seedBase(db: PrismaClient): Promise<void> {
  if ((await db.complianceTemplate.count()) > 0) {
    console.log('평가표가 이미 있어 기본 평가표를 넣지 않았습니다')
    return
  }
  const admin = await db.roleAssignment.findFirst({ where: { role: 'admin', revokedAt: null } })
  if (!admin) throw new Error('관리자 계정이 먼저 있어야 합니다')
  const principle = await groundOf(db, 'PRN')
  const baseline = await groundOf(db, 'BSL')
  await db.$transaction(async (tx) => {
    const template = await tx.complianceTemplate.create({
      data: {
        name: TEMPLATE_NAME,
        description: '운영 중인 시스템이 원칙·기준선을 지키는지 반기마다 점검한다',
        nextItemNo: ITEMS.length + 1,
      },
    })
    await tx.complianceTemplateVersion.create({
      data: {
        templateId: template.id,
        versionNo: 1,
        passThreshold: 900,
        createdBy: admin.userId,
        items: ITEMS.map(({ ground, ...item }, i) => {
          const g = ground === 'principle' ? principle : ground === 'baseline' ? baseline : null
          return { no: i + 1, guide: item.guide ?? null, ...item, grounds: g ? [g] : [] }
        }),
      },
    })
    await tx.complianceApprovalLineVersion.create({
      data: {
        templateId: template.id,
        versionNo: 1,
        createdBy: admin.userId,
        stages: LINE.map((s) => ({ ...s })),
      },
    })
    await tx.auditEntry.create({
      data: {
        action: 'cmp_template.seeded',
        targetType: 'compliance_template',
        targetId: template.id,
        after: { name: TEMPLATE_NAME, items: ITEMS.length, principle, baseline },
        actorId: admin.userId,
        traceId: 'seed',
      },
    })
  })
  console.log(
    `기본 평가표 "${TEMPLATE_NAME}"(${ITEMS.length}항목)과 결재선 틀을 넣었습니다. 근거: ${
      [principle?.code, baseline?.code].filter(Boolean).join(', ') || '없음'
    }`,
  )
}

type Db = Database['client']
type Role = { role: 'architect'; area: ArchitectArea } | { role: 'delivery' | 'sales' }
const ms = (started: number) => `${Date.now() - started}ms`
const NOTE = '근거를 확인한 결과 기준에 미달합니다'

/** 시험 사용자를 만들거나 읽는다(seed:reviews와 같은 이메일 규칙) */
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

async function seedScenarios(mode: 'demo' | 'perf', args: (string | undefined)[]) {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] })
  try {
    const db = app.get(Database, { strict: false }).client
    const subjects = app.get<SubjectReader>(SUBJECT_READER, { strict: false })
    const load = async (id: string): Promise<Subject> => {
      const subject = await subjects.load(id)
      if (!subject) throw new Error('시험 사용자를 읽지 못했다')
      return subject
    }
    const campaigns = app.get(CampaignsService, { strict: false })
    const writer = app.get(AssessmentWriter, { strict: false })
    const views = app.get(AssessmentViews, { strict: false })
    const review = app.get(ComplianceReview, { strict: false })
    const actions = app.get(ActionsService, { strict: false })
    const queries = app.get(AssessmentQueries, { strict: false })
    const dashboard = app.get(ComplianceDashboard, { strict: false })
    const systems = app.get(SystemService, { strict: false })

    const ta = await load(
      await ensureUser(db, 'kim-ta', '김TA', { role: 'architect', area: 'TA' }, 'FIN', '0001'),
    )
    const ta2 = await load(
      await ensureUser(db, 'choi-ta', '최TA', { role: 'architect', area: 'TA' }, 'FIN', '0204'),
    )
    const aa = await load(
      await ensureUser(db, 'han-aa', '한AA', { role: 'architect', area: 'AA' }, 'FIN', '0201'),
    )
    const delivery = await load(
      await ensureUser(db, 'park-delivery', '박수행', { role: 'delivery' }, 'FIN', '0202'),
    )
    const sales = await load(await ensureUser(db, 'lee-sales', '이영업', { role: 'sales' }, 'FIN', '0203'))
    const template = await db.complianceTemplate.findFirst({ where: { name: TEMPLATE_NAME, active: true } })
    if (!template) throw new Error('기본 평가표가 없습니다. 먼저 seed:compliance 로 넣으세요')

    const system = async (name: string) => {
      const found = await db.system.findFirst({ where: { name, mergedIntoId: null } })
      return found?.id ?? (await systems.create(ta, { name, divisionCode: 'FIN' })).id
    }
    const startCampaign = async (name: string, dueOn: string, systemIds: string[]) => {
      const existing = await db.complianceCampaign.findFirst({ where: { name } })
      const id =
        existing?.id ??
        (
          await campaigns.create(ta, {
            name,
            dueOn,
            templateId: template.id,
            divisionCodes: ['FIN'],
            targets: systemIds.map((systemId) => ({
              systemId,
              assessorId: ta.userId,
              selfCheckerId: delivery.userId,
            })),
          })
        ).id
      await campaigns.start(ta, id)
      return id
    }
    /** 자가 점검(모두 충족, 증빙 필요 항목은 링크) 제출 */
    const selfDone = async (code: string) => {
      const v = await views.versionView(delivery, code, 1)
      await writer.saveSelfCheck(delivery, code, 1, v.etag, {
        items: v.items.map((i) => ({
          key: i.key,
          self: {
            answer: 'met' as const,
            note: '',
            links: i.evidenceRequired ? [{ name: '운영 문서', url: 'https://wiki.example.com/ops' }] : [],
            citations: [],
          },
        })),
      })
      await writer.submitSelfCheck(delivery, code, 1)
    }
    /** 판정: 기본 준수, overrides로 항목별 값 */
    const judge = async (
      code: string,
      overrides: Record<string, 'noncompliant' | 'exception' | 'na'> = {},
    ) => {
      const v = await views.versionView(ta, code, 1)
      await writer.saveJudgment(ta, code, 1, v.etag, {
        items: v.items.map((i) => {
          const value = overrides[i.key] ?? 'compliant'
          return {
            key: i.key,
            judgment: { value, note: value === 'compliant' ? '' : NOTE, citations: [] },
            ...(value === 'exception'
              ? {
                  exception: {
                    kind: 'own' as const,
                    reason: '레거시 연계 전환 일정 때문에 한시 유예',
                    expiresOn: new Date(Date.now() + 120 * 86_400_000).toISOString().slice(0, 10),
                  },
                }
              : {}),
          }
        }),
      })
      for (const [key, value] of Object.entries(overrides))
        if (value === 'noncompliant')
          await actions.create(ta, code, {
            title: `${key} 시정`,
            body: '조치 계획을 세우고 기한 안에 반영한다',
            itemKeys: [key],
            assigneeId: delivery.userId,
            dueOn: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
          })
    }
    const approve = async (code: string) => {
      await review.request(ta, code, 1, undefined, [
        { order: 1, userId: ta2.userId },
        { order: 2, userId: aa.userId },
      ])
      await review.decide(ta2, code, 1, { decision: 'approve', acknowledgeUnresolved: true })
      await review.decide(aa, code, 1, { decision: 'approve', acknowledgeUnresolved: true })
    }

    if (mode === 'perf') {
      const count = Number(args[0] ?? '3000')
      const systemCount = Number(args[1] ?? '200')
      const campaignCount = Number(args[2] ?? '20')
      if (!Number.isInteger(count) || count < 1 || count > 3000) throw new Error(USAGE)
      if (!Number.isInteger(systemCount) || systemCount < 1 || systemCount > 200) throw new Error(USAGE)
      if (!Number.isInteger(campaignCount) || campaignCount < 1 || campaignCount > 20) throw new Error(USAGE)
      const started = Date.now()
      const systemIds: string[] = []
      for (let i = 0; i < systemCount; i++) systemIds.push(await system(`컴플라이언스 성능 시스템 ${i + 1}`))
      const perCampaign = Math.ceil(count / campaignCount)
      let made = 0
      for (let c = 0; c < campaignCount && made < count; c++) {
        const targets = Array.from(
          { length: Math.min(perCampaign, count - made) },
          (_, i) => systemIds[(c * 37 + i) % systemIds.length] ?? '',
        )
        const id = await startCampaign(`성능 회차 ${c + 1}`, '2027-12-31', [...new Set(targets)])
        const rows = await db.complianceAssessment.findMany({
          where: { campaignId: id, discardedAt: null },
          select: { artifact: { select: { code: true, latestVersionNo: true, approvedVersionNo: true } } },
        })
        for (const row of rows) {
          made++
          const code = row.artifact.code
          if (row.artifact.approvedVersionNo !== null) continue
          const plan = made % 10
          const meta = await db.complianceVersion.findFirst({
            where: { version: { artifact: { code }, versionNo: 1 } },
            select: { selfSubmittedAt: true },
          })
          if (plan === 0) continue
          if (!meta?.selfSubmittedAt) await selfDone(code)
          if (plan === 1) continue
          await judge(
            code,
            plan === 2
              ? { 'K-1': 'noncompliant' }
              : plan === 3
                ? { 'K-4': 'exception', 'K-9': 'noncompliant' }
                : {},
          )
          if (plan === 4) continue
          await approve(code)
          if (made % 100 === 0) process.stdout.write(`… ${made}/${count} (${ms(started)})\n`)
        }
      }
      process.stdout.write(
        `평가 ${made}건·시스템 ${systemCount}개·회차 ${campaignCount}개 (${ms(started)})\n`,
      )

      const timed = async (label: string, run: () => Promise<unknown>) => {
        const t = Date.now()
        await run()
        process.stdout.write(`${label}: ${ms(t)}\n`)
      }
      const base = { page: 1, limit: 20 }
      const first = await db.complianceCampaign.findFirst({ where: { name: '성능 회차 1' } })
      await timed('목록(첫 페이지)', () => queries.search(ta, base))
      await timed('목록 검색 "성능 시스템 17"', () => queries.search(ta, { ...base, q: '성능 시스템 17' }))
      await timed('목록 등급 필터(미준수)', () => queries.search(ta, { ...base, grade: 'noncompliant' }))
      await timed('목록 열린 시정 조치', () => queries.search(ta, { ...base, openActions: true }))
      await timed('목록(영업)', () => queries.search(sales, base))
      await timed('현황판(전체)', () => dashboard.dashboard(ta, {}))
      await timed('현황판(회차)', () => dashboard.dashboard(ta, { campaignId: first?.id ?? '' }))
      await timed('현황판(영업)', () => dashboard.dashboard(sales, {}))
      return
    }

    // demo: 회원 포털(준수), 포인트 정산(부분 준수·예외·시정 조치), 상품 카탈로그(미준수·시정 조치).
    // 기준선 대조 항목이 섞이지 않도록 다른 시드(ADR·리뷰)가 쓰지 않는 시스템 이름을 쓴다
    const name = '2027 상반기 시연 점검'
    if (await db.complianceCampaign.findFirst({ where: { name } })) {
      process.stdout.write(`시연 데이터가 이미 있습니다(${name})\n`)
      return
    }
    const ids = [await system('회원 포털'), await system('포인트 정산'), await system('상품 카탈로그')]
    const id = await startCampaign(name, '2027-06-30', ids)
    const rows = await db.complianceAssessment.findMany({
      where: { campaignId: id },
      select: { systemId: true, artifact: { select: { code: true } } },
    })
    const codeOf = (systemId: string | undefined) =>
      rows.find((r) => r.systemId === systemId)?.artifact.code ?? ''
    const [member, point, catalog] = ids.map(codeOf)
    for (const code of [member, point, catalog]) if (code) await selfDone(code)
    if (member) {
      await judge(member)
      await approve(member)
    }
    if (point) {
      await judge(point, { 'K-4': 'exception', 'K-9': 'noncompliant', 'K-10': 'noncompliant' })
      await approve(point)
    }
    if (catalog) {
      await judge(catalog, { 'K-1': 'noncompliant' })
      await approve(catalog)
    }
    process.stdout.write(
      [
        `${name}: 회원 포털 ${member} 준수 · 포인트 정산 ${point} 부분 준수(예외 1·시정 조치 2) · 상품 카탈로그 ${catalog} 미준수(시정 조치 1)`,
        '계정: seed-park-delivery(수행) · seed-kim-ta·seed-choi-ta(TA) · seed-han-aa(AA) · seed-lee-sales(영업) @example.com',
      ].join('\n') + '\n',
    )
  } finally {
    await app.close()
  }
}

async function main(): Promise<void> {
  const [mode = 'base', ...args] = process.argv.slice(2)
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
  if (mode !== 'base') await seedScenarios(mode, args)
}

void main().catch((error: unknown) => {
  process.stderr.write(
    `${error instanceof Error ? (process.env['DEBUG'] ? (error.stack ?? error.message) : error.message) : String(error)}\n`,
  )
  process.exitCode = 1
})
