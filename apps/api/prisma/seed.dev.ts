import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { PrincipleReview } from '../src/modules/principles/application/principle-review.js'
import { PrincipleWriter } from '../src/modules/principles/application/principle-writer.js'
import { SUBJECT_READER, type SubjectReader } from '../src/modules/users/index.js'
import type { ArchitectArea, DivisionCode, Role } from '../src/shared/authz/index.js'
import { PiiCipher } from '../src/shared/crypto/pii-cipher.js'
import { Database } from '../src/shared/prisma/transaction.js'

interface SeedUser {
  key: string
  name: string
  grants: { role: Role; area?: ArchitectArea; division: DivisionCode }[]
}

const USERS: SeedUser[] = [
  { key: 'kim-ta', name: '김TA', grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] },
  {
    key: 'lee-ta',
    name: '이TA',
    grants: [
      { role: 'architect', area: 'TA', division: 'FIN' },
      { role: 'architect', area: 'TA', division: 'AIR' },
    ],
  },
  { key: 'park-ta', name: '박TA', grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] },
  { key: 'seo-ta', name: '서TA', grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] },
  { key: 'oh-ta', name: '오TA', grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] },
  { key: 'choi-aa', name: '최AA', grants: [{ role: 'architect', area: 'AA', division: 'COMMON' }] },
  { key: 'yoon-aa', name: '윤AA', grants: [{ role: 'architect', area: 'AA', division: 'COMMON' }] },
  { key: 'jung-sales', name: '정영업', grants: [{ role: 'sales', division: 'FIN' }] },
  { key: 'han-delivery', name: '한수행', grants: [{ role: 'delivery', division: 'AIR' }] },
]

const emailOf = (key: string) => `seed-${key}@example.com`

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] })
  try {
    const db = app.get(Database, { strict: false }).client
    if (await db.artifact.findUnique({ where: { code: 'PRN-AA-0001' } })) {
      process.stdout.write('이미 시험 산출물이 있다\n')
      return
    }
    const team = await db.team.findUniqueOrThrow({ where: { code: 'DTI' } })
    const cipher = new PiiCipher(process.env['PII_ENCRYPTION_KEY'] ?? '')
    const ids = new Map<string, string>()
    for (const [i, seed] of USERS.entries()) {
      const last4 = String(i + 1).padStart(4, '0')
      const user = await db.user.upsert({
        where: { email: emailOf(seed.key) },
        update: {},
        create: {
          email: emailOf(seed.key),
          name: seed.name,
          jobTitle: '시험',
          teamId: team.id,
          phoneCipher: cipher.encrypt(`+8210000${last4}`),
          phoneLast4: last4,
        },
      })
      ids.set(seed.key, user.id)
      for (const grant of seed.grants) {
        const division = await db.division.findUniqueOrThrow({ where: { code: grant.division } })
        const where = {
          userId: user.id,
          role: grant.role,
          architectArea: grant.area ?? null,
          divisionId: division.id,
          revokedAt: null,
        }
        if (!(await db.roleAssignment.findFirst({ where })))
          await db.roleAssignment.create({
            data: { ...where, revokedAt: undefined, grantedBy: user.id },
          })
      }
    }
    const subjects = app.get<SubjectReader>(SUBJECT_READER, { strict: false })
    const subject = async (key: string) => {
      const loaded = await subjects.load(ids.get(key) ?? '')
      if (!loaded) throw new Error(`${key} 사용자를 읽지 못했다`)
      return loaded
    }

    const writer = app.get(PrincipleWriter, { strict: false })
    const review = app.get(PrincipleReview, { strict: false })
    const choi = await subject('choi-aa')
    const { code: prn } = await writer.create(choi, {
      area: 'AA',
      name: '도메인 경계와 느슨한 결합',
      scope: { kind: 'common' },
      statement:
        '애플리케이션은 업무 도메인 경계로 나누고, 다른 도메인과는 공개된 API·이벤트로만 주고받는다.',
      problem: '시스템끼리 서로의 DB·내부 코드를 직접 불러 한 곳을 바꾸면 여러 시스템이 함께 깨진다.',
      benefits: ['변경 영향 범위 축소', '팀별 독립 배포'],
      dos: [
        '도메인마다 소유 팀과 공개 인터페이스를 정한다',
        '도메인 간 호출은 버전이 있는 API·이벤트로 한다',
      ],
      donts: ['다른 도메인의 테이블을 직접 읽거나 쓰지 않는다'],
      checks: ['다른 도메인의 내부(DB·코드)에 직접 의존하는 곳이 있는가?'],
      exceptions: {
        conditions: '레거시 전환 기간에 한시적으로 직접 연계가 불가피할 때',
        process: 'ADR로 승인',
      },
      impacts: {
        organization: '도메인별 소유 팀 지정',
        technology: 'API 게이트웨이·이벤트 브로커 표준 연계',
        cost: '초기 인터페이스 설계 비용이 들지만 변경 비용 감소',
      },
    })
    await review.request(choi, prn, 1, undefined, [ids.get('yoon-aa') ?? ''])
    await review.decide(await subject('yoon-aa'), prn, 1, { decision: 'approve', comment: '시험 승인' })

    process.stdout.write(`${prn}@v1(승인), 사용자 ${USERS.length}명\n`)
  } finally {
    await app.close()
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
