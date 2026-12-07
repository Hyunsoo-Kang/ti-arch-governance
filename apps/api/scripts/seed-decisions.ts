import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { AdrCandidates } from '../src/modules/decisions/application/adr-candidates.js'
import { AdrQueries } from '../src/modules/decisions/application/adr-queries.js'
import { AdrRelations } from '../src/modules/decisions/application/adr-relations.js'
import { AdrReview } from '../src/modules/decisions/application/adr-review.js'
import { type AdrDraftChange, AdrWriter } from '../src/modules/decisions/application/adr-writer.js'
import { AdrViews } from '../src/modules/decisions/application/adr-views.js'
import { ReviewWorkflow } from '../src/modules/reviews/application/review-workflow.js'
import { SystemService } from '../src/modules/taxonomy/application/system.service.js'
import { SUBJECT_READER, type SubjectReader } from '../src/modules/users/index.js'
import type { ArchitectArea, Subject } from '../src/shared/authz/index.js'
import { Database } from '../src/shared/prisma/transaction.js'
import { ensureSeedUser, ms } from './seed-user.js'

const USAGE =
  '사용법: seed:decisions demo | seed:decisions perf [ADR 수 1~1000] [시스템 수 1~200] | seed:decisions cardx'

const CARDX_DECISIONS = [
  {
    area: 'AA',
    user: ['han-aa', '한AA', '0002'],
    title: '카드 정산의 승인·취소 책임 분리',
    context: '중복 취소 요청과 승인 후 부분 취소가 정산 금액에 중복 반영되지 않아야 한다.',
    drivers: ['승인·취소 상태 전이 일관성', '정산 재처리 독립성'],
    options: ['승인 서비스에서 정산까지 처리', '승인·취소를 기록하고 정산 서비스에서 집계'],
    rationale:
      '승인 서비스가 유효한 상태 전이를 결정하고 정산 서비스가 확정 거래만 집계하면 책임과 재처리 범위가 명확해진다.',
  },
  {
    area: 'TA',
    user: ['kim-ta', '김TA', '0001'],
    title: '카드 승인·취소 이벤트의 아웃박스 전달',
    context: '정산 서비스가 중단된 동안에도 승인·취소를 접수하고 복구 후 전달해야 한다.',
    drivers: ['승인 API 가용성', '누락 없는 재전송'],
    options: ['정산 API 동기 호출', '트랜잭션 아웃박스로 비동기 전달'],
    rationale:
      '거래 변경과 발행 대상을 함께 저장하고 이벤트 ID로 중복을 제거하면 장애 후 안전하게 재전송할 수 있다.',
  },
  {
    area: 'DA',
    user: ['cardx-da', '카드정산 DA', '0029'],
    title: '카드 정산 원장의 거래·조정 이력 보존',
    context: '마감 이후 취소와 금액 정정이 발생해도 원거래부터 최종 입금까지 대사할 수 있어야 한다.',
    drivers: ['마감 금액 재현', '원거래와 조정 기록 추적'],
    options: ['원거래 금액을 최신 값으로 덮어쓰기', '원거래를 보존하고 조정 내역을 별도 기록'],
    rationale:
      '조정 행에 원거래 키와 반영일을 저장하면 마감 결과를 재현하고 차이를 거래 단위로 추적할 수 있다.',
  },
] as const satisfies readonly {
  area: ArchitectArea
  user: readonly [string, string, string]
  title: string
  context: string
  drivers: readonly string[]
  options: readonly [string, string]
  rationale: string
}[]

async function seedCardx(database: Database, writer: AdrWriter, subjects: SubjectReader): Promise<void> {
  const scope = { kind: 'divisions', codes: ['FIN'] } as const
  const results = await database.transaction(async () => {
    const db = database.client
    const project = await db.project.findFirstOrThrow({
      where: { code: 'CARDX', division: { code: 'FIN' } },
    })
    const entries = []
    for (const fixture of CARDX_DECISIONS) {
      const existing = await db.artifact.findFirst({
        where: {
          type: 'ADR',
          projectId: project.id,
          searchTitle: fixture.title,
          adr: { architectArea: fixture.area },
        },
        select: { code: true },
      })
      if (existing) {
        entries.push([fixture.area, existing.code])
        continue
      }
      const [key, name, last4] = fixture.user
      const id = await ensureSeedUser(db, key, name, { role: 'architect', area: fixture.area }, 'FIN', last4)
      const actor = await subjects.load(id)
      if (!actor) throw new Error('카드 정산 시험 사용자를 읽지 못했다')
      const changeScope: AdrDraftChange['scope'] = { kind: scope.kind, codes: [...scope.codes] }
      const { code } = await writer.create(actor, {
        area: fixture.area,
        title: fixture.title,
        scope: changeScope,
        projectCode: 'FIN/CARDX',
      })
      const version = await db.artifactVersion.findFirstOrThrow({
        where: { artifact: { code }, versionNo: 1 },
      })
      await writer.saveDraft(actor, code, 1, `"${version.version}"`, {
        title: fixture.title,
        scope: changeScope,
        context: fixture.context,
        drivers: [...fixture.drivers],
        options: fixture.options.map((name) => ({ name, description: '', pros: [], cons: [] })),
        decision: { optionKey: 'index:1', rationale: fixture.rationale },
        consequences: { positive: [], negative: [], risks: [] },
        technologyIds: [],
        systemIds: [],
        grounds: [],
        supersedes: [],
      })
      entries.push([fixture.area, code])
    }
    return entries
  })
  for (const [area, code] of results) console.log(`FIN/CARDX ${area}: ${code}`)
}

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const [mode = 'demo', a, b] = process.argv.slice(2)
  if (mode !== 'demo' && mode !== 'perf' && mode !== 'cardx') throw new Error(USAGE)
  if (mode === 'cardx') {
    const target = new URL(process.env['DATABASE_URL'] ?? '')
    if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) || target.pathname !== '/tig_demo_029')
      throw new Error('cardx 시드는 로컬 tig_demo_029에서만 실행할 수 있습니다')
  }
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] })
  try {
    const database = app.get(Database, { strict: false })
    const db = database.client
    const subjects = app.get<SubjectReader>(SUBJECT_READER, { strict: false })
    const writer = app.get(AdrWriter, { strict: false })
    if (mode === 'cardx') {
      await seedCardx(database, writer, subjects)
      return
    }
    const load = async (id: string): Promise<Subject> => {
      const subject = await subjects.load(id)
      if (!subject) throw new Error('시험 사용자를 읽지 못했다')
      return subject
    }
    const review = app.get(AdrReview, { strict: false })
    const views = app.get(AdrViews, { strict: false })
    const queries = app.get(AdrQueries, { strict: false })
    const candidatesOf = app.get(AdrCandidates, { strict: false })
    const relations = app.get(AdrRelations, { strict: false })
    const workflow = app.get(ReviewWorkflow, { strict: false })
    const systems = app.get(SystemService, { strict: false })

    const fin1 = await load(
      await ensureSeedUser(db, 'kim-ta', '김TA', { role: 'architect', area: 'TA' }, 'FIN', '0001'),
    )
    const fin2 = await load(
      await ensureSeedUser(db, 'seo-ta', '서TA', { role: 'architect', area: 'TA' }, 'FIN', '0004'),
    )
    await ensureSeedUser(db, 'common-ta1', '공통TA1', { role: 'architect', area: 'TA' }, 'COMMON', '0101')
    await ensureSeedUser(db, 'common-ta2', '공통TA2', { role: 'architect', area: 'TA' }, 'COMMON', '0102')

    const techs = new Map(
      (await db.technology.findMany({ where: { mergedIntoId: null } })).map((t) => [t.name, t]),
    )
    if (techs.size === 0) throw new Error('먼저 pnpm --filter api seed 로 기술 목록을 넣으세요')
    const techId = (name: string) => {
      const tech = techs.get(name)
      if (!tech) throw new Error(`기술 없음: ${name}`)
      return tech.id
    }
    const system = async (name: string) => {
      const found = await db.system.findFirst({ where: { name, mergedIntoId: null } })
      return found?.id ?? (await systems.create(fin1, { name, divisionCode: 'FIN' })).id
    }

    const body = (title: string, patch: Partial<AdrDraftChange> = {}): AdrDraftChange => ({
      title,
      scope: { kind: 'divisions', codes: ['FIN'] },
      context: `${title} — 배경 설명`,
      drivers: ['처리량', '장애 격리'],
      options: [
        { name: '대안 A', description: '', pros: ['단순함'], cons: [] },
        { name: '대안 B', description: '', pros: [], cons: ['운영 부담'] },
      ],
      decision: { optionKey: 'index:0', rationale: '동인을 모두 만족한다' },
      consequences: { positive: ['독립 배포'], negative: [], risks: [] },
      technologyIds: [],
      systemIds: [],
      grounds: [],
      supersedes: [],
      ...patch,
    })
    const lockOf = async (code: string, versionNo: number) =>
      `"${(await db.artifactVersion.findFirstOrThrow({ where: { artifact: { code }, versionNo } })).version}"`
    /** 기준선 검토자 요건이 있으면 그 요건을 채우는 후보도 검토자로 넣는다 */
    const approve = async (code: string, versionNo: number, exceptionReason?: string) => {
      const candidates = await workflow.candidates('ADR', fin1, code, versionNo)
      const view = await views.version(fin1, code, versionNo)
      const needed = new Set(view.conformance.map((c) => `${c.citation.split('@')[0]} — ${c.requirement}`))
      const reviewers = [fin2.userId]
      for (const label of needed) {
        const meets = candidates.find((c) => c.meets.includes(label))
        if (meets && !reviewers.includes(meets.userId)) reviewers.push(meets.userId)
      }
      await review.request(
        fin1,
        code,
        versionNo,
        undefined,
        reviewers,
        needed.size > 0 ? exceptionReason : undefined,
      )
      for (const id of reviewers)
        await review.decide(await load(id), code, versionNo, {
          decision: 'approve',
          acknowledgeUnresolved: true,
        })
    }
    const publish = async (title: string, patch: Partial<AdrDraftChange> = {}, exceptionReason?: string) => {
      const { code } = await writer.create(fin1, {
        area: 'TA',
        title,
        scope: { kind: 'divisions', codes: ['FIN'] },
      })
      await writer.saveDraft(fin1, code, 1, await lockOf(code, 1), body(title, patch))
      await approve(code, 1, exceptionReason)
      return code
    }
    /** code를 대체하는 새 ADR을 만들어 승인한다 */
    const supersede = async (code: string, title: string, patch: Partial<AdrDraftChange> = {}) => {
      const { code: next } = await writer.supersedeDraft(fin1, code)
      const current = await views.version(fin1, next, 1)
      await writer.saveDraft(
        fin1,
        next,
        1,
        await lockOf(next, 1),
        body(title, {
          technologyIds: current.technologies.map((t) => t.id),
          systemIds: current.systems.map((s) => s.id),
          supersedes: [code],
          ...patch,
        }),
      )
      await approve(next, 1)
      return next
    }

    if (mode === 'perf') {
      const count = Number(a ?? '1000')
      const systemCount = Number(b ?? '200')
      if (!Number.isInteger(count) || count < 1 || count > 1000 || !Number.isInteger(systemCount))
        throw new Error(USAGE)
      if (systemCount < 1 || systemCount > 200) throw new Error(USAGE)
      const started = Date.now()
      const systemIds: string[] = []
      for (let i = 0; i < systemCount; i++) systemIds.push(await system(`성능 시스템 ${i + 1}`))
      const names = [...techs.keys()]
      let last = ''
      for (let i = 0; i < count; i++)
        last = await publish(
          `성능 결정 ${i + 1}`,
          {
            technologyIds: [techId(names[i % names.length] ?? 'Java')],
            systemIds: [systemIds[i % systemIds.length] ?? ''],
          },
          '성능 시험용 기준선 예외 사유입니다',
        )
      // 대체 사슬 10단계
      let chain = last
      for (let i = 0; i < 10; i++) chain = await supersede(chain, `성능 대체 ${i + 1}`)
      // 근거 20개짜리 ADR
      const { code: grounded } = await writer.create(fin1, {
        area: 'TA',
        title: '성능 근거 20개',
        scope: { kind: 'divisions', codes: ['FIN'] },
      })
      const candidates = await candidatesOf.grounds(fin1, grounded, 1, undefined, undefined)
      const citations = candidates.flatMap((c) =>
        c.kind === 'principle' ? [c.citation] : c.items.map((i) => i.citation),
      )
      await writer.saveDraft(
        fin1,
        grounded,
        1,
        await lockOf(grounded, 1),
        body('성능 근거 20개', { grounds: citations.slice(0, 20) }),
      )
      process.stdout.write(
        `승인 ADR ${count}건·시스템 ${systemCount}개·대체 사슬 10단계·근거 ${Math.min(20, citations.length)}개 (${ms(started)})\n`,
      )

      // 성능 확인(SC-003 목록 필터·검색 2초, SC-006 관계 보기 3초)
      const timed = async (label: string, run: () => Promise<unknown>) => {
        const t = Date.now()
        await run()
        process.stdout.write(`${label}: ${ms(t)}\n`)
      }
      const base = { page: 1, limit: 20, includeRetired: false }
      await timed('목록(첫 페이지)', () => queries.search(fin1, base))
      await timed('목록 검색 "성능 결정 9"', () => queries.search(fin1, { ...base, q: '성능 결정 9' }))
      await timed('목록 기술 필터', () =>
        queries.search(fin1, { ...base, technologyId: techId(names[0] ?? 'Java') }),
      )
      await timed('목록 시스템 필터', () => queries.search(fin1, { ...base, systemId: systemIds[0] }))
      await timed('관계 보기(사슬 끝)', () => relations.graph(fin1, chain))
      await timed('타임라인(기술)', () =>
        relations.timeline(fin1, { technologyId: techId(names[0] ?? 'Java') }),
      )
      return
    }

    // demo: 시스템 3개, 대체 사슬 A←B←C, 기준선 예외 ADR. 실제 현장에서 있을 법한 배경·대안 비교·결정 이유로 채운다
    const order = await system('주문 플랫폼')
    const settle = await system('정산 시스템')
    const portal = await system('고객 포털')
    const kafka = techId('Apache Kafka')
    const option = (name: string, description: string, pros: string[], cons: string[]) => ({
      name,
      description,
      pros,
      cons,
    })
    const first = await publish('주문 이벤트는 REST 동기 호출로 전달한다', {
      technologyIds: [kafka],
      systemIds: [order],
      context:
        '주문 플랫폼은 주문이 확정되면 정산·배송·포인트 세 시스템에 알려야 한다. 오픈까지 3개월이 남았고, 운영 인력은 2명이며, 예상 주문량은 하루 3만 건(피크 초당 40건)이다. 전사 Kafka 클러스터는 아직 구축 중이다.',
      drivers: ['오픈 일정 3개월 안에 연동 완료', '운영 인력 2명으로 운영 가능', '하루 3만 건 처리'],
      options: [
        option(
          'REST 동기 호출',
          '주문 확정 트랜잭션이 끝나면 정산·배송·포인트 API를 차례로 호출한다. 실패하면 3회 재시도하고 실패 목록에 남긴다.',
          ['추가 인프라 없음', '호출 흐름을 로그 하나로 추적', '팀이 이미 익숙함'],
          ['한 시스템이 느리면 주문 확정 응답도 느려짐', '알릴 시스템이 늘 때마다 주문 플랫폼 코드 수정'],
        ),
        option(
          'Kafka 이벤트 발행',
          '주문 확정 이벤트를 토픽에 발행하고 각 시스템이 구독한다.',
          ['시스템 간 결합이 낮음', '구독자를 늘려도 주문 플랫폼은 그대로'],
          ['전사 클러스터가 오픈 일정에 맞지 않음', '최종 일관성·중복 처리 설계가 필요'],
        ),
      ],
      decision: {
        optionKey: 'index:0',
        rationale:
          '전사 Kafka가 오픈 이후에 준비되고, 하루 3만 건은 동기 호출로 충분히 처리된다. 일정과 운영 인력 동인을 만족하는 REST로 우선 연결하고, 구독 시스템이 4개를 넘거나 장애 전파가 생기면 다시 결정한다.',
      },
      consequences: {
        positive: ['추가 인프라 없이 일정 안에 오픈'],
        negative: ['정산 API 장애가 주문 확정 지연으로 번질 수 있음'],
        risks: ['알릴 시스템이 늘면 주문 플랫폼 배포가 잦아짐'],
      },
    })
    const second = await supersede(first, '주문 이벤트는 Kafka로 전달한다', {
      context:
        '오픈 6개월 뒤 알릴 시스템이 5개로 늘었고, 정산 API 장애로 주문 확정이 세 번 지연됐다(최대 12분). 전사 Kafka 클러스터(3노드, 기준선 표준)가 운영 중이라 바로 쓸 수 있다.',
      drivers: [
        '다른 시스템 장애가 주문 확정에 번지지 않을 것',
        '구독 시스템을 늘려도 주문 플랫폼은 그대로',
        '피크 초당 300건',
      ],
      options: [
        option(
          'REST 유지 + 타임아웃·서킷 브레이커',
          '동기 호출은 그대로 두고 호출마다 2초 타임아웃과 서킷 브레이커를 건다.',
          ['변경 범위가 작음'],
          ['장애 전파는 줄지만 사라지지 않음', '구독 시스템 추가마다 코드 수정은 그대로'],
        ),
        option(
          'Kafka 이벤트 발행',
          '주문 확정 후 order-confirmed 토픽에 발행하고, 각 시스템이 자기 속도로 소비한다.',
          ['장애 격리', '전사 클러스터 재사용으로 운영 부담 작음', '구독자 추가가 설정만으로 끝남'],
          ['소비 측 멱등 처리가 필요', 'DB 커밋과 발행 사이에 실패하면 이벤트가 빠질 수 있음'],
        ),
      ],
      decision: {
        optionKey: 'index:1',
        rationale:
          '장애 격리와 구독 확장이 핵심 동인이고, 전사 Kafka가 표준이라 운영 부담이 작다. 커밋 뒤 발행 실패로 인한 유실 가능성은 알고 받아들이며, 발생하면 아웃박스로 보완한다.',
      },
      consequences: {
        positive: ['정산 장애와 주문 확정이 분리됨', '배송·포인트 외 신규 구독이 설정만으로 가능'],
        negative: ['소비 시스템마다 event_id 기준 중복 제거 필요'],
        risks: ['DB 커밋 후 발행 실패 시 이벤트 유실'],
      },
    })
    const third = await supersede(second, '주문 이벤트는 Kafka + 아웃박스로 전달한다', {
      context:
        '브로커 롤링 재시작 중에 주문은 커밋됐지만 발행되지 않은 이벤트 41건이 나왔고, 그만큼 정산이 빠져 수작업으로 맞췄다. 주문 DB(PostgreSQL)와 Kafka 사이의 원자성이 필요하다.',
      drivers: ['이벤트 유실 0건', '주문 저장과 발행의 원자성', '추가 인프라 최소화'],
      options: [
        option(
          '발행 재시도 강화',
          '발행 실패 시 메모리 큐에 담아 재시도한다.',
          ['코드 변경만으로 끝남'],
          ['애플리케이션이 죽으면 큐도 사라짐', '원자성은 여전히 없음'],
        ),
        option(
          'CDC(Debezium)',
          '주문 테이블 변경 로그를 Kafka Connect가 읽어 발행한다.',
          ['애플리케이션 변경이 적음'],
          ['Kafka Connect·Debezium 운영이 새로 필요', '테이블 구조가 이벤트 계약이 됨'],
        ),
        option(
          '트랜잭셔널 아웃박스 + 릴레이',
          '주문과 같은 트랜잭션에서 outbox 테이블에 이벤트를 쓰고, 릴레이가 읽어 Kafka에 발행한 뒤 표시한다.',
          ['커밋되면 반드시 발행됨', '추가 인프라 없음', '이벤트 계약을 코드에서 관리'],
          ['outbox 정리 작업 필요', '최소 한 번 전달이라 소비 측 멱등은 계속 필요'],
        ),
      ],
      decision: {
        optionKey: 'index:2',
        rationale:
          '유실 0건과 원자성을 만족하면서 새 인프라가 필요 없는 것은 아웃박스뿐이다. 릴레이는 FOR UPDATE SKIP LOCKED로 여러 인스턴스가 나눠 처리하고, 발행한 행은 7일 뒤 지운다.',
      },
      consequences: {
        positive: ['브로커 장애·재시작에도 이벤트 유실 없음'],
        negative: ['outbox 테이블 용량과 정리 배치를 관리해야 함'],
        risks: ['릴레이 지연이 길어지면 정산 반영도 늦어짐 — 지연 경보 5분'],
      },
    })
    const exception = await publish(
      '정산 배치는 기존 CentOS 런타임을 한시 유지한다',
      {
        technologyIds: [techId('CentOS')],
        systemIds: [settle],
        context:
          '정산 배치는 공급사 정산 모듈(v5)을 쓰는데, 이 모듈은 CentOS 7에서만 인증됐다. CentOS 7은 2024년 6월 지원이 끝났고 기준선에서 퇴출 예정이다. 공급사는 RHEL 9 인증판(v6)을 2027년 3월에 낸다.',
        drivers: ['월 마감 정산 무중단', '공급사 인증 범위 안에서 운영', '보안 패치 공백 최소화'],
        options: [
          option(
            'RHEL 9로 즉시 이전',
            '모듈 v5를 RHEL 9에 올리고 자체 검증한다.',
            ['기준선 준수', '보안 패치 재개'],
            ['공급사 인증 밖이라 정산 오류 때 지원을 못 받음', '마감 기간 회귀 시험 부담'],
          ),
          option(
            'CentOS 7 한시 유지 + 보완 통제',
            'v6 출시 뒤 3개월 안에 이전한다. 그때까지 배치 서버를 내부망으로 격리하고 월 1회 취약점 점검을 한다.',
            ['검증된 환경 그대로', '마감 위험 없음'],
            ['OS 보안 패치 없음', '기준선 예외 관리 필요'],
          ),
        ],
        decision: {
          optionKey: 'index:1',
          rationale:
            '정산 오류는 금전 손실로 바로 이어져 공급사 인증 밖 운영은 받아들일 수 없다. 패치 공백은 망 격리·접근 통제·월간 점검으로 보완하고, v6 출시 뒤 3개월 안(2027년 6월)에 RHEL 9로 옮긴다.',
        },
        consequences: {
          positive: ['마감 정산 안정성 유지'],
          negative: ['기준선 예외 기간 동안 보완 통제 운영 비용'],
          risks: ['미패치 커널·라이브러리 취약점 노출', '공급사 v6 출시 지연 시 예외 연장 필요'],
        },
      },
      '공급사 정산 모듈 RHEL 9 인증판(2027년 3월) 출시 뒤 3개월 안에 이전한다',
    )
    const portalAdr = await publish('고객 포털 프런트엔드는 React로 만든다', {
      technologyIds: [techId('React'), techId('Next.js')],
      systemIds: [portal],
      context:
        '고객 포털(회원·상품·주문 조회)을 JSP에서 새로 만든다. 사내 공통 디자인 시스템이 React 컴포넌트로 제공되고, 검색 유입이 전체 방문의 40%라 첫 화면 속도와 SEO가 중요하다.',
      drivers: ['공통 디자인 시스템 재사용', '유지보수 인력 확보', '첫 화면 2초 이내·SEO'],
      options: [
        option(
          'React + Next.js',
          '공통 디자인 시스템을 그대로 쓰고 Next.js 서버 렌더링으로 첫 화면을 그린다.',
          ['디자인 시스템 그대로 사용', '서버 렌더링으로 SEO 확보', '사내 React 개발자가 가장 많음'],
          ['Node.js 런타임 운영이 새로 필요'],
        ),
        option(
          'Vue.js + Nuxt',
          'Vue로 만들고 Nuxt로 서버 렌더링한다.',
          ['학습 곡선이 완만함'],
          ['디자인 시스템을 Vue로 다시 만들어야 함(약 3개월)', '사내 Vue 인력 적음'],
        ),
        option(
          '기존 JSP 개선',
          '화면만 다듬고 구조는 유지한다.',
          ['이전 비용 없음'],
          ['모바일 대응·컴포넌트 재사용이 어려움', 'JSP 인력 감소'],
        ),
      ],
      decision: {
        optionKey: 'index:0',
        rationale:
          '공통 디자인 시스템을 그대로 써서 화면 개발 기간이 약 30% 줄고, 사내 React 개발자 풀이 가장 크다. SEO와 첫 화면 속도는 Next.js 서버 렌더링으로 만족한다. Node.js 런타임은 기준선 표준 컨테이너 플랫폼에 올린다.',
      },
      consequences: {
        positive: ['디자인 일관성', '화면 개발 기간 단축'],
        negative: ['Node.js 런타임 운영·패치 대상 추가'],
        risks: ['서버 렌더링 부하가 몰리면 캐시 전략 필요'],
      },
    })
    process.stdout.write(
      `대체 사슬 ${first} ← ${second} ← ${third}, 기준선 예외 ${exception}, 포털 ${portalAdr}\n`,
    )
  } finally {
    await app.close()
  }
}

void main().catch((error: unknown) => {
  process.stderr.write(
    `${error instanceof Error ? (process.env['DEBUG'] ? (error.stack ?? error.message) : error.message) : String(error)}\n`,
  )
  process.exitCode = 1
})
