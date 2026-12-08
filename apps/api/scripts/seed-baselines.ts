import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { BaselineReview } from '../src/modules/baselines/application/baseline-review.js'
import { BaselineWriter } from '../src/modules/baselines/application/baseline-writer.js'
import type { ItemInput, Level } from '../src/modules/baselines/domain/baseline-body.js'
import { PrincipleReview } from '../src/modules/principles/application/principle-review.js'
import { PrincipleWriter } from '../src/modules/principles/application/principle-writer.js'
import { SUBJECT_READER, type SubjectReader } from '../src/modules/users/index.js'
import type { Subject } from '../src/shared/authz/index.js'
import { Database } from '../src/shared/prisma/transaction.js'
import { ensureSeedUser } from './seed-user.js'

const USAGE =
  '사용법: seed:baselines demo | seed:baselines cloud | seed:baselines perf <기준선 수 1~200> <항목 수 1~200>'

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const [mode = 'demo', a, b] = process.argv.slice(2)
  if (mode !== 'demo' && mode !== 'perf' && mode !== 'cloud') throw new Error(USAGE)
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

    const common1 = await load(
      await ensureSeedUser(db, 'common-ta1', '공통TA1', { role: 'architect', area: 'TA' }, 'COMMON', '0101'),
    )
    const common2 = await load(
      await ensureSeedUser(db, 'common-ta2', '공통TA2', { role: 'architect', area: 'TA' }, 'COMMON', '0102'),
    )
    const fin1 = await load(
      await ensureSeedUser(db, 'kim-ta', '김TA', { role: 'architect', area: 'TA' }, 'FIN', '0001'),
    )
    const fin2 = await load(
      await ensureSeedUser(db, 'seo-ta', '서TA', { role: 'architect', area: 'TA' }, 'FIN', '0004'),
    )
    const air1 = await load(
      await ensureSeedUser(db, 'park-ta', '박TA', { role: 'architect', area: 'TA' }, 'AIR', '0003'),
    )
    const air2 = await load(
      await ensureSeedUser(db, 'air-ta2', '항공TA2', { role: 'architect', area: 'TA' }, 'AIR', '0103'),
    )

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

    // 051 클라우드 제공자·서비스 기준선 — 기술 기준표에 클라우드 칸이 생긴다
    const publishCloud = () =>
      publish(common1, common2, {
        name: '클라우드 서비스 공통 기준선',
        scope: { kind: 'common' },
        overview:
          '전사 **퍼블릭 클라우드** 제공자와 서비스 표준이다. 국내 규제 업무는 국내 리전을 쓰고, AI 서비스는 학습 미사용·사설 엔드포인트를 확인한 뒤 쓴다.',
        items: [
          item('AWS', 'standard', { description: '주 제공자 — 서울 리전' }),
          item('Microsoft Azure', 'allowed', { description: 'Microsoft 365·Entra ID 연계 업무' }),
          item('Google Cloud', 'allowed', { description: '데이터 분석·BigQuery 업무' }),
          item('NCP', 'allowed', { description: '공공·금융 규제 업무(국내 CSAP)' }),
          item('Samsung Cloud Platform', 'assess', { description: '그룹사 연계 업무 시범' }),
          item('Heroku', 'prohibited', { description: '국외 저장·사내 통제 밖', replacementNo: 1 }),
          item('Amazon EC2', 'standard'),
          item('Amazon EKS', 'standard', { minVersion: '1.30' }),
          item('Amazon ECS', 'allowed'),
          item('AWS Lambda', 'allowed', { description: '이벤트 처리·배치 보조' }),
          item('AWS Elastic Beanstalk', 'sunset', { sunsetOn: '2027-12-31', replacementNo: 8 }),
          item('Amazon Aurora', 'standard', { minVersion: '3' }),
          item('Amazon RDS', 'allowed'),
          item('Amazon DynamoDB', 'assess'),
          item('Amazon S3', 'standard', { description: '저장 암호화·버전 관리 필수' }),
          item('Amazon CloudFront', 'standard'),
          item('Amazon MSK', 'assess', { description: '자체 Kafka 운영 대안' }),
          item('Amazon Bedrock', 'assess', { description: '학습 미사용·사설 엔드포인트 확인 후' }),
          item('Azure OpenAI Service', 'assess', { description: '학습 미사용·사설 엔드포인트 확인 후' }),
          item('AWS Secrets Manager', 'standard'),
          item('Terraform', 'standard', { minVersion: '1.6' }),
          item('AWS CloudFormation', 'allowed'),
          item('Amazon CloudWatch', 'standard'),
        ],
      })

    if (mode === 'cloud') {
      process.stdout.write(`${await publishCloud()} 승인\n`)
      return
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
        item('Oracle Database', 'allowed', {
          minVersion: '19',
          description:
            '신규 도입은 ADR 필요(대안 PostgreSQL 비교). 보안 패치(RU)는 최신 기준 2분기 이내 적용',
        }),
        item('Oracle Database', 'prohibited', {
          maxVersion: '12',
          description: '11g·12c는 지원 종료 — 19c 이상으로 올린다',
          replacementNo: 3,
        }),
        item('Java', 'standard', { minVersion: '17' }),
        item('Java', 'prohibited', { maxVersion: '8', replacementNo: 5 }),
        item('CentOS', 'sunset', { sunsetOn: '2027-06-30', replacementNo: 9 }),
        item('Rocky Linux', 'standard', { minVersion: '9' }),
        item('Apache Kafka', 'assess', { description: '이벤트 스트리밍 시범 적용 중' }),
        item('Prometheus', 'standard'),
        item('React', 'standard', { minVersion: '18' }),
      ],
    })
    const fin = await publish(fin1, fin2, {
      name: '금융 클라우드·데이터 기준선',
      scope: { kind: 'divisions', codes: ['FIN'] },
      overview:
        '금융 부문은 계정계·정산·원장처럼 강한 일관성과 RAC 고가용이 필요한 업무에 **Oracle 19c 이상**을 표준으로 쓰고, 정보계·신규 MSA·부가 업무는 **PostgreSQL**을 쓴다. 지원 종료 버전(11g·12c)은 공통 기준선대로 금지한다.',
      base: `${common}@v1`,
      items: [
        item('Oracle Database', 'standard', {
          minVersion: '19',
          description:
            '계정계·정산·원장 등 핵심 업무. 신규 도입은 ADR 필요, 보안 패치(RU)는 최신 기준 2분기 이내 적용',
        }),
        item('Oracle Database', 'sunset', {
          minVersion: '18',
          maxVersion: '18',
          sunsetOn: '2027-06-30',
          description: '18c는 지원 종료 — 기한 안에 19c로 올린다',
          replacementNo: 1,
        }),
        item('PostgreSQL', 'standard', { minVersion: '15', description: '정보계·신규 MSA·부가 업무' }),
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
    const cloud = await publishCloud()
    process.stdout.write(
      `${prn}@v1(근거 원칙), ${common}·${fin}(기반 ${common})·${air}(기반 없음)·${cloud} 승인\n`,
    )
  } finally {
    await app.close()
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
