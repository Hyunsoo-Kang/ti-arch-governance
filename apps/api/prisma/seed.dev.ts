import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { ArtifactKernel } from '../src/modules/artifacts/index.js'
import { SUBJECT_READER, type SubjectReader } from '../src/modules/users/index.js'
import { PiiCipher } from '../src/shared/crypto/pii-cipher.js'
import { Database } from '../src/shared/prisma/transaction.js'

const EMAIL = 'seed-architect@example.com'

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
    const user = await db.user.upsert({
      where: { email: EMAIL },
      update: {},
      create: {
        email: EMAIL,
        name: '시험 아키텍트',
        jobTitle: '시험',
        teamId: team.id,
        phoneCipher: cipher.encrypt('+821000000001'),
        phoneLast4: '0001',
      },
    })
    for (const code of ['COMMON', 'FIN'] as const) {
      const division = await db.division.findUniqueOrThrow({ where: { code } })
      const exists = await db.roleAssignment.findFirst({
        where: {
          userId: user.id,
          role: 'architect',
          architectArea: 'AA',
          divisionId: division.id,
          revokedAt: null,
        },
      })
      if (!exists)
        await db.roleAssignment.create({
          data: {
            userId: user.id,
            role: 'architect',
            architectArea: 'AA',
            divisionId: division.id,
            grantedBy: user.id,
          },
        })
    }
    const actor = await app.get<SubjectReader>(SUBJECT_READER, { strict: false }).load(user.id)
    if (!actor) throw new Error('시험 사용자를 읽지 못했다')
    const kernel = app.get(ArtifactKernel, { strict: false })
    const prn = await kernel.create(actor, {
      type: 'PRN',
      architectArea: 'AA',
      divisionCodes: ['COMMON'],
      title: '클라우드 우선 원칙',
      summary: '새 시스템은 클라우드 관리형 서비스를 먼저 검토한다',
      body: { statement: '새 시스템은 클라우드 관리형 서비스를 먼저 검토한다', rationale: '운영 부담 감소' },
      bodySchema: 'principle@1',
    })
    await kernel.transition(actor, prn.code, 1, 'in_review')
    await kernel.transition(actor, prn.code, 1, 'approved')
    const adr = await kernel.create(actor, {
      type: 'ADR',
      architectArea: null,
      divisionCodes: ['FIN'],
      title: '계정계 메시지 브로커 선정',
      summary: '시험용 ADR 초안',
      body: { context: '시험', decision: '관리형 Kafka' },
      bodySchema: 'adr@1',
    })
    await kernel.addReference(actor, { code: adr.code, versionNo: 1 }, `${prn.code}@v1`, 'grounds')
    process.stdout.write(`${prn.code}@v1(승인), ${adr.code}@v1(초안, ${prn.code}@v1 참조)\n`)
  } finally {
    await app.close()
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
