import type { PrismaClient } from '../src/generated/prisma/client.js'
import { normalizeSystemName } from '../src/modules/taxonomy/domain/system.js'
import type { ArchitectArea, DivisionCode } from '../src/shared/authz/index.js'
import { createPrismaClient } from '../src/shared/prisma/prisma.service.js'
import { ensureSeedUser, type SeedGrant } from './seed-user.js'

const USAGE = '사용법: seed:projects demo | seed:projects health-029'

type Phase = 'planning' | 'analysis' | 'design' | 'build' | 'test' | 'transition' | 'operation'
type Member = {
  key: string
  name: string
  role: 'architect' | 'delivery'
  area?: ArchitectArea
  last4: string
}

/**
 * 007·012 프로젝트 시연 데이터(멱등): 네 부문의 프로젝트 8개, 단계·리드 아키텍트·PM·게이트 계획 기한, 관련 시스템,
 * 그 시스템을 대상으로 한 기존 ADR·리뷰를 연결한다. seed:reviews demo·seed:compliance demo·seed:decisions demo 뒤에 돌린다.
 * 게이트 계획 기한은 오늘 기준 상대 날짜라 다시 돌리면 기한 초과·임박 신호가 같은 모양으로 보인다.
 */
type ProjectSeed = {
  division: DivisionCode
  code: string
  name: string
  description: string
  phase: Phase
  status?: 'active' | 'closed'
  /** 오늘 기준 일수 */
  starts: number
  ends: number | null
  lead: Member | string
  pm?: Member | string
  systems: string[]
  /** 게이트 이름 → 오늘 기준 일수 */
  plan: Record<string, number>
  linkArtifacts?: boolean
}

const PROJECTS: ProjectSeed[] = [
  {
    division: 'FIN',
    code: 'NGB',
    name: '차세대 정산',
    description:
      '정산 배치·포인트 정산을 이벤트 기반 새 플랫폼으로 옮긴다. 목표: 일 마감 배치 4시간 → 30분, 정산 오류 재처리 자동화.',
    phase: 'design',
    starts: -150,
    ends: 395,
    lead: 'seed-kim-ta@example.com',
    pm: 'seed-park-delivery@example.com',
    systems: ['정산 시스템', '포인트 정산', '주문 플랫폼'],
    plan: { 착수: -60, 설계: 10, '오픈 전': 300 },
    linkArtifacts: true,
  },
  {
    division: 'FIN',
    code: 'PORTAL',
    name: '고객 접점 포털 개편',
    description:
      '고객·회원 포털을 하나의 접점으로 묶고 상품 카탈로그를 실시간으로 잇는다. 목표: 로그인 전환율 +15%.',
    phase: 'analysis',
    starts: -90,
    ends: 270,
    lead: 'seed-oh-ta@example.com',
    pm: 'seed-park-delivery@example.com',
    systems: ['고객 포털', '회원 포털', '상품 카탈로그'],
    plan: { 착수: -2, 설계: 85 },
    linkArtifacts: true,
  },
  {
    division: 'FIN',
    code: 'CARDX',
    name: '카드 승인 고도화',
    description:
      '카드 승인 경로를 이중화하고 부정거래 탐지를 실시간 스트림으로 바꾼다. 목표: 승인 p99 200ms 이하.',
    phase: 'planning',
    starts: 20,
    ends: 380,
    lead: 'seed-seo-ta@example.com',
    systems: ['카드 승인', '부정거래 탐지'],
    plan: { 착수: 45, 설계: 140 },
  },
  {
    division: 'AIR',
    code: 'CKIN',
    name: '모바일 체크인 재구축',
    description:
      '모바일 체크인·탑승권 발급을 클라우드 네이티브로 재구축한다. 목표: 성수기 동시 접속 5만, 장애 전환 1분.',
    phase: 'test',
    starts: -300,
    ends: 60,
    lead: 'seed-park-ta@example.com',
    pm: 'seed-han-delivery@example.com',
    systems: ['체크인 시스템', '탑승권 발급'],
    plan: { '오픈 전': 8 },
  },
  {
    division: 'AIR',
    code: 'CREW',
    name: '승무원 스케줄링 최적화',
    description: '승무원 편성·스케줄을 최적화 엔진으로 자동화한다. 노조 협약 규칙을 규칙 엔진으로 관리.',
    phase: 'planning',
    starts: 30,
    ends: 420,
    lead: 'seed-air-ta2@example.com',
    systems: ['승무원 스케줄'],
    plan: { 착수: 70 },
  },
  {
    division: 'LOG',
    code: 'WMS2',
    name: '차세대 창고관리',
    description: '창고 관리·배송 추적을 통합하고 RFID 입출고를 붙인다. 이행 단계: 거점별 순차 전환.',
    phase: 'transition',
    starts: -420,
    ends: -2,
    lead: { key: 'log-ta', name: '물류TA', role: 'architect', area: 'TA', last4: '0301' },
    pm: { key: 'log-delivery', name: '물류수행', role: 'delivery', last4: '0302' },
    systems: ['창고 관리', '배송 추적'],
    plan: {},
  },
  {
    division: 'MOB',
    code: 'EVCS',
    name: 'EV 충전 플랫폼',
    description: '충전기 관제·결제·차량 데이터를 하나의 플랫폼으로 묶는다. OCPP 2.0.1 표준을 따른다.',
    phase: 'design',
    starts: -60,
    ends: 300,
    lead: { key: 'mob-ta', name: '모빌리티TA', role: 'architect', area: 'TA', last4: '0401' },
    pm: { key: 'mob-delivery', name: '모빌리티수행', role: 'delivery', last4: '0402' },
    systems: ['충전 관제', '차량 데이터 허브'],
    plan: { 설계: 49, '오픈 전': 200 },
  },
  {
    division: 'MOB',
    code: 'FLEET',
    name: '법인 차량 관제',
    description: '법인 차량 위치·운행 기록 관제. 2026년 상반기 오픈 후 운영 이관 완료.',
    phase: 'operation',
    status: 'closed',
    starts: -600,
    ends: -150,
    lead: { key: 'mob-ta', name: '모빌리티TA', role: 'architect', area: 'TA', last4: '0401' },
    systems: ['차량 데이터 허브'],
    plan: {},
  },
]

const HEALTH_PROJECTS: ProjectSeed[] = [
  ...PROJECTS.filter((p) => p.division === 'FIN' && p.code === 'CARDX').map((p) => ({
    ...p,
    description: '카드 승인·취소를 안정적으로 접수하고 거래별 정산 및 대사 이력을 추적한다.',
    phase: 'design' as const,
    starts: -45,
    lead: 'seed-kim-ta@example.com',
    pm: 'seed-park-delivery@example.com',
    plan: { 착수: -5, 설계: 40 },
  })),
  {
    division: 'LOG',
    code: 'MFGQ',
    name: '생산 실적·품질 추적',
    description: '공정별 생산 실적과 검사 결과를 수집하고 원자재부터 출하품까지 로트 이력을 연결한다.',
    phase: 'design',
    starts: -30,
    ends: 180,
    lead: 'seed-log-ta@example.com',
    pm: 'seed-log-delivery@example.com',
    systems: ['공정 실적·품질 관리', '창고 관리'],
    plan: { 설계: 7 },
  },
  ...PROJECTS.filter((p) => p.division === 'AIR' && p.code === 'CKIN').map((p) => ({
    ...p,
    plan: { '오픈 전': 30 },
  })),
]

const dayFromToday = (offset: number): Date => {
  const now = new Date(Date.now() + 9 * 3_600_000)
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset))
}

async function ensureMember(db: PrismaClient, member: Member | string, division: DivisionCode) {
  if (typeof member === 'string') {
    const user = await db.user.findUnique({ where: { email: member }, select: { id: true } })
    return user?.id ?? null
  }
  const grant: SeedGrant =
    member.role === 'architect' ? { role: 'architect', area: member.area } : { role: member.role }
  return ensureSeedUser(db, member.key, member.name, grant, division, member.last4)
}

async function ensureSystem(db: PrismaClient, name: string, divisionId: string, createdBy: string) {
  const normalizedName = normalizeSystemName(name)
  const found = await db.system.findUnique({
    where: { normalizedName },
    select: { id: true, mergedIntoId: true },
  })
  if (found) return found.mergedIntoId ?? found.id
  return (await db.system.create({ data: { name, normalizedName, divisionId, createdBy } })).id
}

type StackSeed = {
  role: 'web' | 'was' | 'app' | 'db' | 'batch' | 'other'
  name: string
  count: number
  cpu: number
  mem: number
  parts: [string, string, string?][]
}

/** 045 시연 서버 구성 — 실제 현장에서 흔한 조합과 정확한 버전(일부는 지원 종료·취약점이 있는 버전) */
const STACKS: Record<string, StackSeed[]> = {
  '정산 시스템': [
    {
      role: 'web',
      name: 'WEB',
      count: 2,
      cpu: 4,
      mem: 8,
      parts: [
        ['Red Hat Enterprise Linux', '7.9'],
        ['WebToB', '5.0.0.6'],
      ],
    },
    {
      role: 'was',
      name: 'AP',
      count: 2,
      cpu: 8,
      mem: 32,
      parts: [
        ['Red Hat Enterprise Linux', '7.9'],
        ['JEUS', '8.5.4', '도메인 2개'],
        ['Java', '8.0.392'],
        ['Spring Framework', '5.3.27'],
        ['MyBatis', '3.5.11'],
      ],
    },
    {
      role: 'db',
      name: 'DB',
      count: 2,
      cpu: 16,
      mem: 128,
      parts: [
        ['Red Hat Enterprise Linux', '7.9'],
        ['Oracle Database', '19.21', 'RAC'],
      ],
    },
  ],
  // 기준선 금지 버전 시연: Oracle 11g(12c 이하 금지)·Java 8(8 이하 금지)이 남은 레거시
  '포인트 정산': [
    {
      role: 'was',
      name: 'AP',
      count: 2,
      cpu: 8,
      mem: 16,
      parts: [
        ['Red Hat Enterprise Linux', '7.9'],
        ['Oracle WebLogic', '12.2.1.4'],
        ['Java', '8.0.202'],
      ],
    },
    {
      role: 'db',
      name: 'DB',
      count: 1,
      cpu: 16,
      mem: 64,
      parts: [
        ['Red Hat Enterprise Linux', '7.9'],
        ['Oracle Database', '11.2.0.4', '19c 전환 예정'],
      ],
    },
  ],
  '고객 포털': [
    {
      role: 'web',
      name: 'WEB',
      count: 2,
      cpu: 2,
      mem: 4,
      parts: [
        ['Rocky Linux', '9.3'],
        ['NGINX', '1.24.0'],
      ],
    },
    {
      role: 'was',
      name: 'AP',
      count: 3,
      cpu: 4,
      mem: 16,
      parts: [
        ['Rocky Linux', '9.3'],
        ['Apache Tomcat', '9.0.80'],
        ['Java', '17.0.9'],
        ['Spring Boot', '2.7.18'],
      ],
    },
    {
      role: 'db',
      name: 'DB',
      count: 2,
      cpu: 8,
      mem: 64,
      parts: [
        ['Rocky Linux', '9.3'],
        ['PostgreSQL', '15.4'],
      ],
    },
  ],
  '창고 관리': [
    {
      role: 'was',
      name: 'AP',
      count: 2,
      cpu: 8,
      mem: 16,
      parts: [
        ['Ubuntu LTS', '22.04'],
        ['Apache Tomcat', '10.1.20'],
        ['Java', '21.0.2'],
        ['Spring Boot', '3.2.5'],
      ],
    },
    {
      role: 'db',
      name: 'DB',
      count: 2,
      cpu: 8,
      mem: 64,
      parts: [
        ['Ubuntu LTS', '22.04'],
        ['MySQL', '8.0.36'],
      ],
    },
  ],
  '충전 관제': [
    {
      role: 'app',
      name: 'API',
      count: 3,
      cpu: 4,
      mem: 8,
      parts: [
        ['Kubernetes', '1.28.9'],
        ['Node.js', '18.19.0'],
        ['NestJS', '10.3.0'],
      ],
    },
    { role: 'db', name: '캐시', count: 3, cpu: 2, mem: 16, parts: [['Redis', '7.2.4']] },
  ],
}

async function seedStacks(db: PrismaClient, actorId: string): Promise<string[]> {
  const lines: string[] = []
  for (const [systemName, servers] of Object.entries(STACKS)) {
    const system = await db.system.findUnique({ where: { normalizedName: normalizeSystemName(systemName) } })
    if (!system) continue
    const techIds = new Map<string, string>()
    for (const name of new Set(servers.flatMap((s) => s.parts.map(([tech]) => tech)))) {
      const tech = await db.technology.findFirst({ where: { name, active: true, mergedIntoId: null } })
      if (!tech) throw new Error(`카탈로그에 없는 기술: ${name} (prisma db seed 먼저)`)
      techIds.set(name, tech.id)
    }
    await db.$transaction([
      db.systemServer.deleteMany({ where: { systemId: system.id } }),
      ...servers.map((s, i) =>
        db.systemServer.create({
          data: {
            systemId: system.id,
            role: s.role,
            environment: 'prod',
            name: s.name,
            count: s.count,
            cpuCores: s.cpu,
            memoryGb: s.mem,
            sortOrder: i,
            components: {
              create: s.parts.map(([tech, version, note], j) => ({
                technologyId: techIds.get(tech) ?? '',
                version,
                note: note ?? null,
                sortOrder: j,
              })),
            },
          },
        }),
      ),
      db.system.update({
        where: { id: system.id },
        data: { stackVersion: { increment: 1 }, stackUpdatedAt: new Date(), stackUpdatedBy: actorId },
      }),
    ])
    lines.push(
      `${systemName}: 서버 ${servers.length}묶음, 구성 요소 ${servers.reduce((n, s) => n + s.parts.length, 0)}개`,
    )
  }
  return lines
}

async function main(): Promise<void> {
  const mode = process.argv[2]
  if (mode !== 'demo' && mode !== 'health-029') throw new Error(USAGE)
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 demo를 쓸 수 없다')
  const url = process.env['MIGRATION_DATABASE_URL']
  if (!url) throw new Error('MIGRATION_DATABASE_URL이 필요하다')
  if (mode === 'health-029') {
    const target = new URL(url)
    if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) || target.pathname !== '/tig_demo_029')
      throw new Error('health-029 시드는 로컬 tig_demo_029에서만 실행할 수 있습니다')
  }
  const projects = mode === 'health-029' ? HEALTH_PROJECTS : PROJECTS
  const db = createPrismaClient(url)
  try {
    const admin = await db.user.findFirst({
      where: { assignments: { some: { role: 'admin', revokedAt: null } } },
      select: { id: true },
    })
    if (!admin) throw new Error('관리자 계정이 없습니다(seed:dev 먼저)')
    const gates = new Map(
      (await db.reviewGate.findMany({ where: { active: true }, select: { id: true, name: true } })).map(
        (g) => [g.name, g.id],
      ),
    )
    if (mode === 'health-029') {
      for (const p of projects)
        for (const gate of Object.keys(p.plan))
          if (!gates.has(gate)) throw new Error(`활성 게이트가 없습니다: ${gate}`)
    }
    const lines: string[] = []
    for (const p of projects) {
      const division = await db.division.findUniqueOrThrow({ where: { code: p.division } })
      const systemIds = []
      for (const name of p.systems) systemIds.push(await ensureSystem(db, name, division.id, admin.id))
      const fields = {
        name: p.name,
        description: p.description,
        phase: p.phase,
        status: p.status ?? 'active',
        startsOn: dayFromToday(p.starts),
        endsOn: p.ends === null ? null : dayFromToday(p.ends),
        leadArchitectId: await ensureMember(db, p.lead, p.division),
        pmId: p.pm ? await ensureMember(db, p.pm, p.division) : null,
      }
      const project = await db.project.upsert({
        where: { divisionId_code: { divisionId: division.id, code: p.code } },
        update: fields,
        create: { ...fields, divisionId: division.id, code: p.code, createdBy: admin.id },
      })
      await db.$transaction([
        db.projectSystem.deleteMany({ where: { projectId: project.id } }),
        db.projectSystem.createMany({
          data: systemIds.map((systemId) => ({ projectId: project.id, systemId })),
        }),
        db.projectGatePlan.deleteMany({ where: { projectId: project.id } }),
        db.projectGatePlan.createMany({
          data: Object.entries(p.plan).flatMap(([gate, offset]) => {
            const gateId = gates.get(gate)
            return gateId ? [{ projectId: project.id, gateId, dueOn: dayFromToday(offset) }] : []
          }),
        }),
      ])
      let linked = 0
      if (p.linkArtifacts) {
        const result = await db.artifact.updateMany({
          where: {
            projectId: null,
            divisions: { some: { divisionId: division.id } },
            OR: [
              { type: 'REV', review: { systemId: { in: systemIds } } },
              {
                type: 'ADR',
                versions: { some: { adrSystems: { some: { systemId: { in: systemIds } } } } },
              },
            ],
          },
          data: { projectId: project.id },
        })
        linked = result.count
      }
      lines.push(
        `${p.division}/${p.code} ${p.name}: ${p.phase}, 시스템 ${systemIds.length}개, 게이트 계획 ${Object.keys(p.plan).length}개, ADR·리뷰 ${linked}건 연결`,
      )
    }
    if (mode === 'demo') lines.push(...(await seedStacks(db, admin.id)))
    console.log(lines.join('\n'))
  } finally {
    await db.$disconnect()
  }
}

await main()
