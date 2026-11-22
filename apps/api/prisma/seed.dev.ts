import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { ArtifactKernel } from '../src/modules/artifacts/index.js'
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
      name: '클라우드 관리형 서비스 우선',
      scope: { kind: 'common' },
      statement: '새 시스템은 클라우드 **관리형 서비스**를 먼저 검토한다.',
      rationale: '운영 부담을 줄이고 확장성과 가용성을 표준화한다.',
      implications: '- 관리형 서비스를 쓰지 않으면 이유를 ADR로 남긴다\n- 비용 검토를 함께 한다',
    })
    await review.request(choi, prn, 1, undefined, [ids.get('yoon-aa') ?? ''])
    await review.decide(await subject('yoon-aa'), prn, 1, { decision: 'approve', comment: '시험 승인' })

    const kernel = app.get(ArtifactKernel, { strict: false })
    const kim = await subject('kim-ta')
    const bsl = await kernel.create(kim, {
      type: 'BSL',
      architectArea: 'TA',
      divisionCodes: ['FIN'],
      title: '금융 클라우드 기준선',
      summary: '시험용 기준선',
      body: { text: '관리형 Kubernetes를 기본으로 한다' },
      bodySchema: 'baseline@1',
    })
    await kernel.addReference(kim, { code: bsl.code, versionNo: 1 }, `${prn}@v1`, 'grounds')
    await kernel.transition(kim, bsl.code, 1, 'in_review')
    await kernel.transition(await subject('seo-ta'), bsl.code, 1, 'approved')
    process.stdout.write(`${prn}@v1(승인), ${bsl.code}@v1(승인, ${prn}@v1 참조), 사용자 ${USERS.length}명\n`)
  } finally {
    await app.close()
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
