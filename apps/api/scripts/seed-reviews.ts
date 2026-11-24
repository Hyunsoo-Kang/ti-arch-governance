import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client.js'

/**
 * 리뷰 기준 데이터 시드(005 research R15). 게이트가 하나도 없을 때만 기본 게이트 3개와 게이트별 체크리스트·결재선 틀 v1을 넣는다
 * (멱등). 운영에는 사용자가 직접 실행한다. 시연·성능 데이터는 demo·perf 모드(Polish T067).
 */

const USAGE = '사용법: seed:reviews | seed:reviews demo | seed:reviews perf [리뷰 수] [시스템 수]'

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

async function main(): Promise<void> {
  const [mode = 'base'] = process.argv.slice(2)
  const url = process.env['MIGRATION_DATABASE_URL'] ?? process.env['DATABASE_URL']
  if (!url) throw new Error('DATABASE_URL이 필요합니다')
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) })
  try {
    if (mode === 'base') await seedBase(db)
    else throw new Error(USAGE)
  } finally {
    await db.$disconnect()
  }
}

await main()
