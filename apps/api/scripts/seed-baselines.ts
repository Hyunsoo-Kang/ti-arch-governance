import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { BaselineReview } from '../src/modules/baselines/application/baseline-review.js'
import { BaselineWriter } from '../src/modules/baselines/application/baseline-writer.js'
import type { ItemInput, Level } from '../src/modules/baselines/domain/baseline-body.js'
import { PrincipleReview } from '../src/modules/principles/application/principle-review.js'
import { PrincipleWriter } from '../src/modules/principles/application/principle-writer.js'
import { SUBJECT_READER, type SubjectReader } from '../src/modules/users/index.js'
import type { ArchitectArea, DivisionCode, Subject } from '../src/shared/authz/index.js'
import { PiiCipher } from '../src/shared/crypto/pii-cipher.js'
import { Database } from '../src/shared/prisma/transaction.js'

const USAGE = '사용법: seed:baselines demo | seed:baselines perf <기준선 수 1~200> <항목 수 1~200>'

type Db = Database['client']

/** 시험 사용자를 만들거나 읽는다(seed.dev와 같은 이메일 규칙). */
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
    const principles = app.get(PrincipleWriter, { strict: false })
    const principleReview = app.get(PrincipleReview, { strict: false })
    const writer = app.get(BaselineWriter, { strict: false })
    const review = app.get(BaselineReview, { strict: false })

    const common1 = await load(await ensureUser(db, 'common-ta1', '공통TA1', 'TA', 'COMMON', '0101'))
    const common2 = await load(await ensureUser(db, 'common-ta2', '공통TA2', 'TA', 'COMMON', '0102'))
    const fin1 = await load(await ensureUser(db, 'kim-ta', '김TA', 'TA', 'FIN', '0001'))
    const fin2 = await load(await ensureUser(db, 'seo-ta', '서TA', 'TA', 'FIN', '0004'))
    const air1 = await load(await ensureUser(db, 'park-ta', '박TA', 'TA', 'AIR', '0003'))
    const air2 = await load(await ensureUser(db, 'air-ta2', '항공TA2', 'TA', 'AIR', '0103'))

    const techs = new Map(
      (await db.technology.findMany({ where: { mergedIntoId: null } })).map((t) => [t.name, t]),
    )
    if (techs.size === 0) throw new Error('먼저 pnpm --filter api seed 로 기술 목록을 넣으세요')
    const item = (name: string, level: Level, extra: Partial<ItemInput> = {}): ItemInput => {
      const tech = techs.get(name)
      if (!tech) throw new Error(`기술 없음: ${name}`)
      return {
        technologyId: tech.id,
        categoryId: tech.defaultCategoryId,
        minVersion: null,
        maxVersion: null,
        level,
        sunsetOn: null,
        description: '',
        replacementNo: null,
        ...extra,
      }
    }

    const { code: prn } = await principles.create(common1, {
      area: 'TA',
      name: '관리형 플랫폼 우선',
      scope: { kind: 'common' },
      statement: '새 시스템은 검증된 관리형 플랫폼을 먼저 쓴다.',
      problem: '시스템마다 플랫폼을 따로 골라 운영 부담과 보안·가용성 수준이 제각각이다.',
      benefits: ['운영 부담 감소', '보안·가용성 표준화'],
      dos: ['기준선에서 표준·허용 기술을 고른다'],
      donts: ['기준선 밖 플랫폼을 승인 없이 들이지 않는다'],
      checks: ['쓰는 플랫폼이 기준선의 표준·허용 기술인가?'],
      exceptions: { conditions: '기준선 기술로 요구를 충족할 수 없을 때', process: 'ADR로 승인' },
      impacts: { organization: '', technology: '기준선 기술로 수렴', cost: '' },
    })
    await principleReview.request(common1, prn, 1, undefined, [common2.userId])
    await principleReview.decide(common2, prn, 1, { decision: 'approve' })
    const grounds = [`${prn}@v1`]

    const publish = async (
      author: Subject,
      reviewer: Subject,
      input: {
        name: string
        scope: { kind: 'common' } | { kind: 'divisions'; codes: ('FIN' | 'AIR' | 'LOG' | 'MOB')[] }
        overview: string
        items: ItemInput[]
        base?: string
      },
    ) => {
      const { code } = await writer.create(author, { area: 'TA', name: input.name, scope: input.scope })
      const lock = (
        await db.artifactVersion.findFirstOrThrow({ where: { artifact: { code }, versionNo: 1 } })
      ).version
      await writer.saveDraft(author, code, 1, `"${lock}"`, {
        name: input.name,
        scope: input.scope,
        overview: input.overview,
        items: input.items,
        grounds,
        base: input.base ?? null,
      })
      await review.request(author, code, 1, undefined, [reviewer.userId])
      await review.decide(reviewer, code, 1, { decision: 'approve', acknowledgeUnresolved: true })
      return code
    }

    if (mode === 'perf') {
      const count = Number(a ?? '100')
      const size = Number(b ?? '50')
      if (
        !Number.isInteger(count) ||
        count < 1 ||
        count > 200 ||
        !Number.isInteger(size) ||
        size < 1 ||
        size > 200
      )
        throw new Error(USAGE)
      const names = [...techs.keys()]
      const started = Date.now()
      for (let i = 0; i < count; i++) {
        const items = Array.from({ length: size }, (_, j) => {
          const name = names[(i + j) % names.length] ?? 'Java'
          const round = Math.floor(j / names.length)
          return item(
            name,
            (['standard', 'allowed', 'assess', 'prohibited'] as const)[(i + j) % 4] ?? 'standard',
            {
              minVersion: `${round * 10 + 1}`,
              maxVersion: `${round * 10 + 9}`,
            },
          )
        })
        await publish(fin1, fin2, {
          name: `성능 기준선 ${i + 1}`,
          scope: { kind: 'divisions', codes: ['FIN'] },
          overview: '성능 시험',
          items,
        })
      }
      process.stdout.write(
        `승인된 기준선 ${count}개 × 항목 ${size}개 (${((Date.now() - started) / 1000).toFixed(1)}초)\n`,
      )
      return
    }

    const common = await publish(common1, common2, {
      name: '클라우드·데이터 공통 기준선',
      scope: { kind: 'common' },
      overview:
        '전사 신규 시스템의 **클라우드·데이터** 표준이다. 부문 기준선은 이 기준선을 기반으로 달라지는 항목만 적는다.',
      items: [
        item('Kubernetes', 'standard', { minVersion: '1.28' }),
        item('PostgreSQL', 'standard', { minVersion: '14' }),
        item('Oracle Database', 'allowed', { minVersion: '19' }),
        item('Java', 'standard', { minVersion: '17' }),
        item('Java', 'prohibited', { maxVersion: '8', replacementNo: 4 }),
        item('CentOS', 'sunset', { sunsetOn: '2027-06-30', replacementNo: 7 }),
        item('Rocky Linux', 'standard', { minVersion: '9' }),
        item('Apache Kafka', 'assess', { description: '이벤트 스트리밍 시범 적용 중' }),
        item('Prometheus', 'standard'),
        item('React', 'standard', { minVersion: '18' }),
      ],
    })
    const fin = await publish(fin1, fin2, {
      name: '금융 클라우드·데이터 기준선',
      scope: { kind: 'divisions', codes: ['FIN'] },
      overview: '금융 부문은 규제 대응을 위해 상용 DB 신규 도입을 막고 이벤트 스트리밍을 표준으로 쓴다.',
      base: `${common}@v1`,
      items: [
        item('Oracle Database', 'prohibited'),
        item('Apache Kafka', 'standard', { minVersion: '3.5' }),
        item('HashiCorp Vault', 'standard'),
      ],
    })
    const air = await publish(air1, air2, {
      name: '항공 운영 기준선',
      scope: { kind: 'divisions', codes: ['AIR'] },
      overview: '항공 운영 시스템 기준선(기반 없음).',
      items: [
        item('Oracle Database', 'assess'),
        item('Microsoft SQL Server', 'allowed'),
        item('Datadog', 'standard'),
      ],
    })
    process.stdout.write(`${prn}@v1(근거 원칙), ${common}·${fin}(기반 ${common})·${air}(기반 없음) 승인\n`)
  } finally {
    await app.close()
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
