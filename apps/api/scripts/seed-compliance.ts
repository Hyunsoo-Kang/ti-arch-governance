import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client.js'

/**
 * 컴플라이언스 기준 데이터 시드(006 research C22, FR-004). 평가표가 하나도 없을 때만 예시 평가표 "운영 시스템 정기 점검"
 * 10항목과 결재선 틀(1단계 TA, 2단계 영역 무관) v1을 넣는다(멱등). 근거는 승인된 원칙·기준선이 있으면 인용하고, 없으면 비운다.
 * 운영에는 사용자가 직접 실행한다.
 */

const USAGE = '사용법: seed:compliance'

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

async function main(): Promise<void> {
  const [mode = 'base'] = process.argv.slice(2)
  if (mode !== 'base') throw new Error(USAGE)
  const url = process.env['MIGRATION_DATABASE_URL'] ?? process.env['DATABASE_URL']
  if (!url) throw new Error('DATABASE_URL이 필요합니다')
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) })
  try {
    await seedBase(db)
  } finally {
    await db.$disconnect()
  }
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
