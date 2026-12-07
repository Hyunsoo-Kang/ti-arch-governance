import { spawnSync } from 'node:child_process'
import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import type { PrismaClient } from '../src/generated/prisma/client.js'
import { BaselineReview } from '../src/modules/baselines/application/baseline-review.js'
import { BaselineWriter } from '../src/modules/baselines/application/baseline-writer.js'
import type { ItemInput, Level } from '../src/modules/baselines/domain/baseline-body.js'
import { ActionsService } from '../src/modules/compliance/application/actions.service.js'
import { AssessmentViews } from '../src/modules/compliance/application/assessment-views.js'
import { CampaignsService } from '../src/modules/compliance/application/campaigns.service.js'
import { ComplianceReview } from '../src/modules/compliance/application/compliance-profile.js'
import { JudgmentWriter } from '../src/modules/compliance/application/judgment-writer.js'
import { SelfCheckWriter } from '../src/modules/compliance/application/self-check-writer.js'
import { AdrReview } from '../src/modules/decisions/application/adr-review.js'
import { AdrViews } from '../src/modules/decisions/application/adr-views.js'
import { type AdrDraftChange, AdrWriter } from '../src/modules/decisions/application/adr-writer.js'
import { FindingsService } from '../src/modules/gate-reviews/application/findings.service.js'
import { RevReview } from '../src/modules/gate-reviews/application/review-profile.js'
import { ReviewViews } from '../src/modules/gate-reviews/application/review-views.js'
import { ReviewWriter } from '../src/modules/gate-reviews/application/review-writer.js'
import { PrincipleReview } from '../src/modules/principles/application/principle-review.js'
import { PrincipleWriter } from '../src/modules/principles/application/principle-writer.js'
import type { PrincipleBodyV2 } from '../src/modules/principles/domain/principle-body.js'
import { ReviewWorkflow } from '../src/modules/reviews/application/review-workflow.js'
import { SystemService } from '../src/modules/taxonomy/application/system.service.js'
import { SUBJECT_READER, type SubjectReader } from '../src/modules/users/index.js'
import type { ArchitectArea, DivisionCode, Role, Subject } from '../src/shared/authz/index.js'
import { PiiCipher } from '../src/shared/crypto/pii-cipher.js'
import { createPrismaClient } from '../src/shared/prisma/prisma.service.js'
import { Database, type Db } from '../src/shared/prisma/transaction.js'

/**
 * 금호타이어 POC 데이터(로컬 전용). 업무 데이터·E2E 계정·알림·감사·AI 이력을 모두 비우고(관리자 계정, 조직·부문,
 * 기술 분류만 남김) 금호타이어 함평공장 MES·POP와 이벤트 스트리밍 플랫폼을 물류(LOG) 부문 고객사 데이터로 채운다.
 * 내용은 실제 진행 중인 함평 MES·POP 구축 TF의 기술 구성·결정·리스크를 바탕으로 한다(개인 정보·접속 정보 제외).
 * 모든 산출물은 앱 서비스 계층으로 만들어 버전·결재·감사 기록이 실제와 같은 모양이다.
 *
 * 사용법: pnpm --filter api seed:kumho --yes   (로컬 DB가 아니면 거부)
 */

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])
const KEEP = new Set([
  '_prisma_migrations',
  'division',
  'org_unit',
  'team',
  'taxonomy_term',
  'technology',
  'technology_relation',
  'app_user',
  'auth_identity',
  'role_assignment',
  'session',
  'ai_settings',
  'ai_division_policy',
])

const dayFromToday = (offset: number): Date => {
  const now = new Date(Date.now() + 9 * 3_600_000)
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset))
}
const isoDay = (offset: number) => dayFromToday(offset).toISOString().slice(0, 10)
const log = (line: string) => process.stdout.write(`${line}\n`)

// ───────────────────────────── 1. 정리 ─────────────────────────────

async function reset(db: PrismaClient): Promise<void> {
  const tables = (
    await db.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`
  )
    .map((t) => t.tablename)
    .filter((t) => !KEEP.has(t))
  // 감사 기록은 추가만 허용(트리거)이라, 로컬 초기화에서만 같은 트랜잭션 안에서 TRUNCATE 막기를 잠시 끈다
  await db.$transaction([
    db.$executeRawUnsafe('ALTER TABLE "audit_entry" DISABLE TRIGGER "audit_entry_no_truncate"'),
    db.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE`),
    db.$executeRawUnsafe('ALTER TABLE "audit_entry" ENABLE TRIGGER "audit_entry_no_truncate"'),
  ])

  // 실제 관리자만 남긴다(E2E가 관리자 권한을 준 e2e-* 계정은 지운다)
  const admins = (
    await db.roleAssignment.findMany({
      where: { role: 'admin', revokedAt: null, user: { email: { not: { startsWith: 'e2e-' } } } },
      select: { userId: true },
    })
  ).map((a) => a.userId)
  if (admins.length === 0) throw new Error('관리자 계정이 없습니다. 관리자를 먼저 만드세요')
  const others = { userId: { notIn: admins } }
  await db.session.deleteMany({ where: others })
  await db.authIdentity.deleteMany({ where: others })
  await db.roleAssignment.deleteMany({ where: others })
  const removed = await db.user.deleteMany({ where: { id: { notIn: admins } } })

  // E2E가 등록한 카탈로그 밖 기술(기본 카탈로그는 다음 단계 seed가 다시 맞춘다)
  const { TECHNOLOGIES } = await import('../prisma/technologies.js')
  const catalog = new Set(TECHNOLOGIES.map((t) => t.name))
  const extra = (await db.technology.findMany({ select: { id: true, name: true } })).filter(
    (t) => !catalog.has(t.name),
  )
  const ids = extra.map((t) => t.id)
  await db.technologyRelation.deleteMany({ where: { OR: [{ fromId: { in: ids } }, { toId: { in: ids } }] } })
  await db.technology.updateMany({ where: { mergedIntoId: { in: ids } }, data: { mergedIntoId: null } })
  await db.technology.deleteMany({ where: { id: { in: ids } } })
  log(
    `정리: 테이블 ${tables.length}개 비움, 사용자 ${removed.count}명 삭제(관리자 ${admins.length}명 유지), 카탈로그 밖 기술 ${ids.length}개 삭제`,
  )
}

function run(script: string, ...args: string[]): void {
  const result = spawnSync('pnpm', ['run', '--silent', script, ...args], { stdio: 'inherit' })
  if (result.status !== 0) throw new Error(`${script} 실패`)
}

// ───────────────────────────── 2. 사람 ─────────────────────────────

type Grant = { role: Role; area?: ArchitectArea; division: DivisionCode }
type Person = { key: string; name: string; jobTitle: string; team: string; last4: string; grants: Grant[] }

/** 아키텍트는 TI팀, 수행·영업은 공항/물류사업팀. 이름은 시연용 가상 인물 */
const PEOPLE = {
  commonTa: {
    key: 'kh-common-ta',
    name: '정우진',
    jobTitle: '수석 아키텍트',
    team: 'DTI',
    last4: '2001',
    grants: [
      { role: 'architect', area: 'TA', division: 'COMMON' },
      { role: 'architect', area: 'AA', division: 'COMMON' },
      // 금호 점검의 최종 승인자(공통 기준선 요건 + 물류 부문 결재선을 함께 채움)
      { role: 'architect', area: 'TA', division: 'LOG' },
    ],
  },
  commonTa2: {
    key: 'kh-common-ta2',
    name: '한서연',
    jobTitle: '책임 아키텍트',
    team: 'DTI',
    last4: '2002',
    grants: [
      { role: 'architect', area: 'TA', division: 'COMMON' },
      { role: 'architect', area: 'AA', division: 'COMMON' },
    ],
  },
  ta: {
    key: 'kh-log-ta',
    name: '김도현',
    jobTitle: 'TA',
    team: 'DTI',
    last4: '2011',
    grants: [
      { role: 'architect', area: 'TA', division: 'LOG' },
      { role: 'architect', area: 'DA', division: 'LOG' },
    ],
  },
  ta2: {
    key: 'kh-log-ta2',
    name: '이수민',
    jobTitle: 'TA',
    team: 'DTI',
    last4: '2012',
    grants: [
      { role: 'architect', area: 'TA', division: 'LOG' },
      { role: 'architect', area: 'DA', division: 'LOG' },
    ],
  },
  aa: {
    key: 'kh-log-aa',
    name: '박지훈',
    jobTitle: 'AA',
    team: 'DTI',
    last4: '2013',
    grants: [{ role: 'architect', area: 'AA', division: 'LOG' }],
  },
  aa2: {
    key: 'kh-log-aa2',
    name: '최유나',
    jobTitle: 'AA',
    team: 'DTI',
    last4: '2014',
    grants: [{ role: 'architect', area: 'AA', division: 'LOG' }],
  },
  pm: {
    key: 'kh-log-pm',
    name: '강태윤',
    jobTitle: '함평 MES·POP PM',
    team: 'SCN',
    last4: '2021',
    grants: [{ role: 'delivery', division: 'LOG' }],
  },
  platform: {
    key: 'kh-log-platform',
    name: '윤하린',
    jobTitle: '이벤트 플랫폼 리드',
    team: 'SCN',
    last4: '2022',
    grants: [{ role: 'delivery', division: 'LOG' }],
  },
  sales: {
    key: 'kh-log-sales',
    name: '서준호',
    jobTitle: '금호타이어 영업 대표',
    team: 'SCN',
    last4: '2031',
    grants: [{ role: 'sales', division: 'LOG' }],
  },
} satisfies Record<string, Person>

async function ensurePerson(db: Db, p: Person, grantedBy: string): Promise<string> {
  const email = `seed-${p.key}@example.com`
  const team = await db.team.findUniqueOrThrow({ where: { code: p.team } })
  const cipher = new PiiCipher(process.env['PII_ENCRYPTION_KEY'] ?? '')
  const user = await db.user.upsert({
    where: { email },
    update: { name: p.name, jobTitle: p.jobTitle, teamId: team.id },
    create: {
      email,
      name: p.name,
      jobTitle: p.jobTitle,
      teamId: team.id,
      phoneCipher: cipher.encrypt(`+8210002${p.last4}`),
      phoneLast4: p.last4,
    },
  })
  for (const g of p.grants) {
    const divisionId = (await db.division.findUniqueOrThrow({ where: { code: g.division } })).id
    const where = {
      userId: user.id,
      role: g.role,
      architectArea: g.area ?? null,
      divisionId,
      revokedAt: null,
    }
    if (!(await db.roleAssignment.findFirst({ where })))
      await db.roleAssignment.create({ data: { ...where, revokedAt: undefined, grantedBy } })
  }
  return user.id
}

// ───────────────────────────── 3. 원칙 ─────────────────────────────

type PrincipleSeed = {
  key: string
  area: ArchitectArea
  common: boolean
  name: string
} & Omit<PrincipleBodyV2, 'scope'>

const ADR_PROCESS =
  '수행팀이 대안·영향·보완 대책을 담은 ADR을 작성하고 해당 영역 아키텍트 2인이 승인한다. 승인된 예외는 다음 정기 점검에서 다시 본다.'

const PRINCIPLES: PrincipleSeed[] = [
  {
    key: 'secrets',
    area: 'TA',
    common: true,
    name: '시크릿은 평문으로 남기지 않는다',
    statement:
      '비밀번호·키·토큰은 코드, 설정 파일, 메시지 토픽, 로그 어디에도 평문으로 두지 않고, 시크릿 저장소나 환경 변수 이름으로만 참조한다.',
    problem:
      '연계 설정을 파일이나 메시지 플랫폼 설정 토픽에 그대로 저장하면서 DB 비밀번호가 평문으로 남는 사례가 프로젝트마다 반복된다. 개발 기본 비밀번호가 저장소에 남은 채 운영에 나가거나, 약한 알고리즘(MD5·DES)으로 감싼 값을 암호화로 착각하는 경우도 있다.',
    benefits: [
      '설정·토픽·저장소가 유출돼도 자격 증명은 노출되지 않는다',
      '비밀번호 교체가 배포 없이 저장소에서 끝난다',
      '보안 점검의 반복 지적 항목을 없앤다',
    ],
    dos: [
      '설정에는 값 대신 환경 변수 이름이나 시크릿 저장소 경로를 적는다',
      '값을 꼭 저장해야 하면 AES-GCM 같은 인증 암호로 봉인하고 키는 분리 보관한다',
      'Jasypt 등 설정 암호화를 쓸 때는 PBKDF2+AES 계열 알고리즘과 IV를 쓴다',
      '개발 기본 계정·비밀번호는 운영 전환 체크리스트에서 교체를 확인한다',
    ],
    donts: [
      'Kafka Connect 커넥터 설정·생성 JSON에 DB 비밀번호를 그대로 넣지 않는다',
      'PBEWithMD5AndDES 같은 폐기 알고리즘으로 감싼 값을 암호화로 인정하지 않는다',
      '임시 관리자 비밀번호를 로그로 출력하지 않는다',
    ],
    checks: [
      '저장소·설정 파일·커넥터 설정에 평문 자격 증명이 남아 있지 않은가?',
      '설정 암호화 알고리즘이 승인 목록에 있는가?',
      '운영 전환 전에 개발 기본 비밀번호를 교체했는가?',
    ],
    exceptions: {
      conditions:
        '공급사 제품이 환경 변수·시크릿 저장소 참조를 지원하지 않는 경우(파일 권한 600·접근 기록으로 보완)',
      process: ADR_PROCESS,
    },
    impacts: {
      organization: '프로젝트마다 시크릿 보관 책임자를 정하고 교체 주기를 운영 절차에 넣는다.',
      technology: '시크릿 저장소 또는 환경 변수 주입 방식을 표준 배포 템플릿에 반영한다.',
      cost: '초기 설정 작업이 늘지만 유출 사고·재발급 비용이 줄어든다.',
    },
  },
  {
    key: 'transport',
    area: 'TA',
    common: true,
    name: '전송 구간은 암호화와 인증을 기본으로 한다',
    statement:
      '내부망이라도 시스템 간 전송은 TLS로 암호화하고, 모든 클라이언트와 내부 제어 채널은 인증을 거친다.',
    problem:
      '"폐쇄망이라 괜찮다"는 이유로 평문 리스너가 운영 경로로 쓰이고, 클러스터 제어 채널은 방화벽만으로 통제되는 경우가 있다. TLS 리스너를 만들어 두고도 DNS·인증서 준비가 늦어 쓰지 않는 일도 생긴다.',
    benefits: [
      '내부 단말 하나가 오염돼도 자격 증명과 생산 데이터가 도청되지 않는다',
      '인증 없는 접속이 없어 접근 기록이 완전해진다',
    ],
    dos: [
      '메시징은 SASL_SSL(SCRAM-SHA-512 + TLS)을 운영 경로로 쓴다',
      'TLS용 FQDN·인증서 발급을 착수 단계 일정에 넣는다',
      '컨트롤러·관리 채널도 인증을 적용하고 ACL 기본값은 거부로 둔다',
    ],
    donts: [
      'SASL_PLAINTEXT 등 평문 리스너를 운영 경로로 쓰지 않는다',
      '방화벽만으로 내부 제어 채널을 보호한다고 판단하지 않는다',
    ],
    checks: [
      '운영 클라이언트가 접속하는 리스너가 모두 TLS인가?',
      '제어 채널(컨트롤러 등)에 인증이 있는가?',
      'ACL에서 allow.everyone.if.no.acl.found가 false인가?',
    ],
    exceptions: {
      conditions:
        '레거시 단말이 TLS를 지원하지 않아 교체 전까지 평문이 불가피한 구간(전용 망 분리·기한 명시)',
      process: ADR_PROCESS,
    },
    impacts: {
      organization: '인프라·네트워크 담당과 인증서·DNS 준비 일정을 맞춘다.',
      technology: '클라이언트 라이브러리 설정에 truststore·SASL 메커니즘을 추가한다.',
      cost: 'TLS 처리로 CPU가 소폭 늘어난다.',
    },
  },
  {
    key: 'layers',
    area: 'AA',
    common: true,
    name: '레이어 규칙은 사람이 아니라 도구가 지킨다',
    statement:
      '도메인 코드는 프레임워크에 의존하지 않게 나누고, 그 의존 방향 규칙은 빌드 단계의 검사 도구로 강제한다.',
    problem:
      '설계서에는 헥사고날·클린 아키텍처라고 적혀 있지만, 일정이 급해지면 화면 코드가 DB를 직접 부르고 도메인에 프레임워크 어노테이션이 섞인다. 코드 리뷰로만 막다 보니 시스템마다 지켜지는 정도가 다르다.',
    benefits: [
      '규칙 위반을 리뷰 전에 빌드가 잡는다',
      '도메인 로직을 프레임워크 교체·업그레이드와 분리해 시험하기 쉽다',
      '여러 업체가 함께 개발해도 구조가 무너지지 않는다',
    ],
    dos: [
      'Java는 ArchUnit, 프런트엔드는 ESLint 경계 규칙(FSD 등)으로 레이어 의존을 검사한다',
      '생성 코드는 생성기에서만 바꾸고 손으로 고치지 않는다',
      '경고를 오류로 다루는 빌드 설정(TreatWarningsAsErrors 등)을 쓴다',
    ],
    donts: ['검사 규칙을 끄거나 예외 목록을 늘려서 빌드를 통과시키지 않는다'],
    checks: ['레이어 의존 규칙이 빌드에서 자동 검사되는가?', '생성 코드가 수작업으로 바뀐 흔적이 없는가?'],
    exceptions: { conditions: '공급사 프레임워크가 구조를 강제하는 패키지 영역', process: ADR_PROCESS },
    impacts: {
      organization: '업체 착수 교육에 레이어 규칙과 검사 도구 사용법을 넣는다.',
      technology: '빌드 파이프라인에 구조 검사 단계를 추가한다.',
      cost: '초기 규칙 작성 비용이 들지만 구조 붕괴로 인한 재작업이 줄어든다.',
    },
  },
  {
    key: 'change-locality',
    area: 'AA',
    common: true,
    name: '변경은 한곳에 국한되게',
    statement:
      '유지보수성은 가독성이 아니라 변경이 퍼지는 범위로 판단한다. 비즈니스 규칙 하나는 한 모듈에 둔다.',
    problem:
      '단가 계산·등급 판정 같은 규칙이 화면 검증, 서비스, 배치 SQL, 리포트 쿼리에 조금씩 흩어져 있어, 규칙 하나를 바꾸면 여러 팀의 코드를 함께 고쳐야 한다. 한 곳을 빠뜨리면 화면과 배치의 결과가 달라지는 장애로 이어진다.',
    benefits: [
      '규칙 변경이 한 모듈의 수정과 그 모듈의 시험으로 끝난다',
      '변경 영향 범위를 리뷰에서 바로 알 수 있다',
      '화면·배치·연계가 같은 결과를 낸다',
    ],
    dos: [
      '업무 규칙은 도메인 모듈 한 곳에 두고 화면·배치·연계는 그 모듈을 호출한다',
      '설계 리뷰에서 "이 규칙이 바뀌면 고칠 곳"을 목록으로 적어 본다',
      '같은 규칙이 SQL과 코드에 이중으로 있으면 한쪽을 원천으로 정한다',
    ],
    donts: [
      '화면 검증과 서버 검증에 같은 규칙을 따로 구현하고 동기화를 사람에게 맡기지 않는다',
      '가독성을 이유로 하나의 규칙을 여러 레이어에 쪼개 배치하지 않는다',
    ],
    checks: [
      '규칙 하나를 바꾸면 몇 개 파일·서비스를 고쳐야 하나?',
      '같은 규칙이 두 곳 이상에 구현되어 있지 않은가?',
    ],
    exceptions: {
      conditions: '성능 때문에 규칙을 DB 쿼리로 내려야 하는 대량 집계(원천 규칙과 같은 시험으로 검증)',
      process: ADR_PROCESS,
    },
    impacts: {
      organization: '규칙마다 소유 모듈과 담당 팀을 정한다.',
      technology: '도메인 모듈을 화면·배치·연계가 공유하는 구조가 필요하다.',
      cost: '초기 모듈 분리 비용이 들지만 규칙 변경 비용과 불일치 장애가 줄어든다.',
    },
  },
  {
    key: 'duplication',
    area: 'AA',
    common: true,
    name: '잘못된 추상화보다 중복',
    statement: '진짜 같은 개념일 때만 공유하고, 겉모습만 비슷한 로직은 중복을 허용한다.',
    problem:
      'DRY(Don’t Repeat Yourself)를 코드 모양이 같다는 뜻으로 받아들여, 서로 다른 이유로 바뀌는 로직을 공통 함수로 묶는 일이 잦다. 한쪽 요구가 바뀔 때마다 공통 함수에 분기와 플래그가 늘어나 결국 아무도 손대지 못하는 코드가 된다.',
    benefits: [
      '한 업무의 변경이 다른 업무로 번지지 않는다',
      '공통 모듈이 플래그 덩어리로 변하지 않는다',
      '진짜 공통 개념은 더 분명하게 드러난다',
    ],
    dos: [
      '공유하기 전에 두 호출처가 같은 이유로, 같은 시점에 바뀌는지 확인한다',
      '세 번째 사례가 나와 개념이 분명해질 때 추상화한다',
      '잘못 묶인 공통 코드는 다시 펼쳐(인라인) 각 호출처로 되돌린다',
    ],
    donts: [
      '호출처별 분기·플래그 인자를 늘려 공통 함수를 유지하지 않는다',
      '코드 모양이 비슷하다는 이유만으로 공통 모듈을 만들지 않는다',
    ],
    checks: ['두 호출처가 같은 이유로 바뀌는가?', '공통 함수에 호출처를 구분하는 플래그·분기가 있는가?'],
    exceptions: {
      conditions: '보안·감사처럼 모든 곳이 반드시 같은 동작이어야 하는 횡단 관심사',
      process: '설계 리뷰에서 공통화 사유를 확인한다(ADR 불필요).',
    },
    impacts: {
      organization: '코드 리뷰 기준에 "같은 이유로 바뀌는가" 질문을 넣는다.',
      technology: '공통 라이브러리 범위를 진짜 공통 개념으로 좁힌다.',
      cost: '중복 코드가 일부 늘지만 공통 모듈 수정의 파급 비용이 줄어든다.',
    },
  },
  {
    key: 'flow',
    area: 'AA',
    common: true,
    name: '흐름이 보이는 분해',
    statement: '함수 길이가 아니라 상태 전이가 드러나는지를 기준으로 나눈다.',
    problem:
      '"함수는 20줄 이하" 같은 기준으로 잘게 쪼개다 보니, 주문 확정이나 실적 마감 같은 한 흐름을 이해하려면 여러 파일과 계층을 오가야 한다. 어느 단계에서 상태가 바뀌는지 보이지 않아 장애 분석이 오래 걸린다.',
    benefits: [
      '한 업무 흐름을 한 곳에서 처음부터 끝까지 읽을 수 있다',
      '상태가 바뀌는 지점이 드러나 장애 분석이 빨라진다',
      '신규 인력이 흐름을 빨리 익힌다',
    ],
    dos: [
      '업무 흐름의 단계와 상태 전이를 한 함수·한 클래스에서 순서대로 보이게 쓴다',
      '세부 계산은 이름이 분명한 함수로 빼되, 상태 변경은 흐름 쪽에 둔다',
      '흐름 문서(시퀀스·상태도)와 코드 구조를 맞춘다',
    ],
    donts: [
      '길이 기준만으로 흐름을 여러 파일로 흩지 않는다',
      '상태 변경을 깊은 호출 안쪽 부수 효과로 숨기지 않는다',
    ],
    checks: [
      '한 흐름을 이해하려면 몇 곳을 오가야 하나?',
      '상태가 바뀌는 지점을 코드에서 바로 찾을 수 있는가?',
    ],
    exceptions: {
      conditions: '프레임워크가 단계를 나누는 구조(배치 Step 등) — 단계 목록을 한 곳에 정의',
      process: '설계 리뷰에서 확인한다(ADR 불필요).',
    },
    impacts: {
      organization: '리뷰에서 함수 길이 대신 흐름 가시성을 본다.',
      technology: '정적 분석 규칙의 길이 기준을 완화하거나 경고로 낮춘다.',
      cost: '추가 비용 없음.',
    },
  },
  {
    key: 'state-model',
    area: 'AA',
    common: true,
    name: '상태는 오해할 수 없게',
    statement:
      '중요한 상태는 boolean 조합이 아니라 enum이나 명시적 상태 모델로 표현하고, 불변식을 코드로 강제한다.',
    problem:
      'is_sent·is_failed·is_retry 같은 플래그 조합으로 상태를 표현하면 "발송됐는데 실패" 같은 불가능한 조합이 데이터에 생기고, 화면·배치가 그 조합을 저마다 다르게 해석한다. 재처리 대상 조회 조건도 조합마다 달라 누락이 생긴다.',
    benefits: [
      '불가능한 상태가 데이터에 들어오지 않는다',
      '상태 전이가 한 곳에 정의되어 화면·배치·조회가 같은 의미를 쓴다',
      '재처리·정리 대상 조회가 단순해진다',
    ],
    dos: [
      '상태는 enum 또는 상태 모델(허용 전이 목록)로 정의하고 전이 함수로만 바꾼다',
      'DB에도 CHECK 제약·상태 컬럼으로 불변식을 건다',
      '예: 아웃박스는 pending → published | parked 세 상태만 두고, published_at·parked_at 중 하나만 채운다',
    ],
    donts: [
      '상태를 여러 boolean 컬럼 조합으로 표현하지 않는다',
      '상태 컬럼을 전이 함수 밖에서 직접 UPDATE 하지 않는다',
    ],
    checks: ['불가능한 상태 조합이 타입상 표현 가능한가?', '허용 전이가 코드 한 곳에 정의되어 있는가?'],
    exceptions: {
      conditions: '외부 패키지 테이블처럼 스키마를 바꿀 수 없는 경우(읽을 때 상태 모델로 변환)',
      process: ADR_PROCESS,
    },
    impacts: {
      organization: '데이터 모델 리뷰에 상태 정의 항목을 넣는다.',
      technology: '상태 enum·CHECK 제약·전이 함수가 필요하다.',
      cost: '초기 모델링 시간이 늘지만 데이터 정합성 보정 비용이 줄어든다.',
    },
  },
  {
    key: 'failure',
    area: 'AA',
    common: true,
    name: '실패 동작도 설계 대상',
    statement: '오류·재시도·중복 실행 시 데이터 정합성을 명시적으로 설계한다.',
    problem:
      '정상 흐름만 설계하고 실패는 "재시도하면 된다"로 넘기면, 재시도가 중복 적재를 만들고 부분 실패가 반쯤 반영된 데이터를 남긴다. 일시 장애와 영구 오류를 구분하지 않아 멀쩡한 요청이 격리되거나, 반대로 끝없이 재시도하기도 한다.',
    benefits: [
      '재시도·재처리를 해도 데이터가 틀어지지 않는다',
      '장애 후 복구 절차가 설계 단계에서 정해진다',
      '일시 장애로 인한 불필요한 격리·수동 개입이 줄어든다',
    ],
    dos: [
      '연계·배치마다 실패 시 동작(재시도·멱등 키·보상·격리)을 설계서에 적는다',
      '최소 한 번 전달을 전제로 멱등 키(예: event_id)로 적재한다',
      '일시 장애(브로커 다운·리더 선출)와 영구 오류를 구분해, 일시 장애는 시도 횟수로 세지 않는다',
      '최대 시도 후에는 격리하고 재처리 절차를 둔다(예: 아웃박스 parked)',
    ],
    donts: ['키 없는 insert를 재시도하지 않는다', '실패를 로그만 남기고 삼켜 데이터 누락을 숨기지 않는다'],
    checks: [
      '재시도 시 중복이 생기나?',
      '부분 실패는 어떻게 복구하나?',
      '일시 장애와 영구 오류를 구분하는가?',
    ],
    exceptions: {
      conditions: '손실이 허용되는 샘플성 데이터로 소유 팀이 손실 허용 범위를 명시한 경우',
      process: ADR_PROCESS,
    },
    impacts: {
      organization: '격리 데이터 확인·재처리 담당을 운영 절차에 넣는다.',
      technology: '멱등 키·아웃박스·DLQ 같은 실패 처리 장치를 표준으로 쓴다.',
      cost: '설계 시간이 늘지만 데이터 보정·장애 대응 비용이 줄어든다.',
    },
  },
  {
    key: 'boundary',
    area: 'AA',
    common: true,
    name: '경계에서 계약 분리',
    statement: 'API·DB·외부 호출 경계에서는 내부 모델과 외부 계약을 분리한다.',
    problem:
      '외부 시스템의 응답 구조나 다른 팀의 이벤트 스키마를 그대로 도메인 객체로 쓰면, 상대가 필드 하나를 바꿀 때마다 내부 도메인 코드와 화면까지 고쳐야 한다. 반대로 내부 리팩터링이 외부 계약을 깨뜨리기도 한다.',
    benefits: [
      '외부 계약이 바뀌어도 변환 계층만 고친다',
      '내부 모델을 자유롭게 개선해도 외부 계약은 유지된다',
      '계약 변경이 명시적인 버전·승인 절차를 거친다',
    ],
    dos: [
      '경계마다 계약 타입(DTO·Avro 레코드·API 스키마)을 따로 두고 변환 함수를 거친다',
      '이벤트 계약은 스키마 우선(Avro)으로 정의하고 생성 클래스는 경계에서만 쓴다',
      '계약 변경은 호환성 검사와 소유 팀 승인을 거친다',
    ],
    donts: [
      '외부 응답·생성 클래스를 도메인 객체로 그대로 쓰지 않는다',
      'ORM 엔티티를 API 응답으로 그대로 내보내지 않는다',
    ],
    checks: ['외부 스키마가 바뀌면 내부 도메인 코드도 바뀌나?', '경계마다 변환 계층이 있는가?'],
    exceptions: {
      conditions: '단순 조회 프록시처럼 내부 모델이 없는 경우',
      process: '설계 리뷰에서 확인한다(ADR 불필요).',
    },
    impacts: {
      organization: '계약 소유 팀과 변경 승인 절차가 필요하다.',
      technology: '변환 계층·스키마 레지스트리·API 계약 문서를 쓴다.',
      cost: '변환 코드가 늘지만 외부 변경의 파급 비용이 줄어든다.',
    },
  },
  {
    key: 'contract',
    area: 'AA',
    common: false,
    name: '공장 이벤트는 스키마 계약이 진실의 원천이다',
    statement:
      'MES·POP가 주고받는 모든 이벤트는 Avro 스키마(.avsc)를 먼저 정의해 레지스트리에 등록하고, 코드·발행 헬퍼·적재 DDL은 스키마에서 생성한다.',
    problem:
      'POP 팀과 MES 팀이 메신저로 스키마 파일을 주고받으면서 버전이 엇갈리고, 같은 이벤트를 팀마다 다른 필드 이름으로 해석해 적재 오류가 났다. 이벤트마다 직렬화·적재 코드를 손으로 쓰다 보니 필드 추가 한 번에 세 곳을 고쳐야 했다.',
    benefits: [
      '발행·소비·적재가 같은 계약을 보므로 해석 차이가 없다',
      '필드 추가는 스키마 한 곳만 바꾸면 클래스·DDL이 따라 생성된다',
      '호환성 검사로 깨지는 변경이 운영에 나가기 전에 막힌다',
    ],
    dos: [
      '이벤트 계약 관리 플랫폼에서 스키마 변경을 요청하고 승인(요청자 외 승인자)을 받는다',
      '계약의 소유자는 발행(Producer) 팀이며 소비 팀은 조회만 한다',
      '모든 이벤트에 event_id·event_time 엔벨로프를 넣는다',
      '신규 필드는 기본값을 반드시 준다(BACKWARD·FULL 호환 유지)',
    ],
    donts: [
      '생성된 클래스·DDL을 손으로 고치지 않는다',
      '레지스트리에 등록되지 않은 스키마로 운영 토픽에 발행하지 않는다',
      '범용 payload JSON 문자열에 업무 필드를 숨겨 계약을 우회하지 않는다',
    ],
    checks: [
      '운영 토픽마다 승인된 계약과 소유 팀이 있는가?',
      '호환성 모드가 레지스트리에 실제로 강제되어 있는가?',
      '생성물이 스키마와 일치하는가(재생성 시 차이 없음)?',
    ],
    exceptions: {
      conditions:
        '설비 공급사가 고정 포맷만 내보내 스키마 계약을 적용할 수 없는 구간(수집 어댑터에서 계약으로 변환)',
      process: ADR_PROCESS,
    },
    impacts: {
      organization: '이벤트마다 소유 팀을 지정하고, 플랫폼 관리자가 변경 승인을 맡는다.',
      technology: 'Apicurio Registry(ccompat)·코드 생성기·계약 관리 플랫폼을 쓴다.',
      cost: '스키마 정의 시간이 늘지만 연계 장애·수작업 코드가 줄어든다.',
    },
  },
  {
    key: 'lossless',
    area: 'TA',
    common: false,
    name: '생산 이벤트는 잃지 않고, 두 번 와도 한 번만 적재한다',
    statement:
      '생산 실적·설비 이벤트는 메시징 장애 중에도 유실되지 않게 발행하고, 최소 한 번 전달을 전제로 적재는 멱등하게 만든다.',
    problem:
      '브로커 롤링 재시작이나 리더 선출 중에 발행이 실패하면 실적 이벤트가 사라지거나, 재시도로 같은 실적이 두 번 적재돼 라인별 집계가 틀어진다. 키 없는 insert 적재(pk.mode=none)가 중복을 그대로 쌓는 곳도 있다.',
    benefits: [
      '클러스터 일시 장애가 실적 누락으로 이어지지 않는다',
      '재시도·재처리를 해도 집계가 틀어지지 않는다',
      '장애 후 복구가 "다시 보내기"만으로 끝난다',
    ],
    dos: [
      '운영 워커는 트랜잭셔널 아웃박스(PostgreSQL)에 먼저 쓰고 릴레이가 재발행한다',
      '프로듀서는 acks=all·멱등 프로듀서를 쓰고 토픽은 RF=3·min.insync.replicas=2로 만든다',
      '적재 키는 (event_id, event_time) 복합 키로 upsert 한다',
      'event_id는 재시도 루프 밖에서 한 번만 만든다',
    ],
    donts: [
      '키 없이 insert만 하는 싱크(pk.mode=none)로 운영 이벤트를 적재하지 않는다',
      '일시 장애를 재시도 실패 횟수로 세어 멀쩡한 메시지를 격리하지 않는다',
    ],
    checks: [
      '발행 경로가 브로커 다운 중에도 이벤트를 보존하는가?',
      '싱크가 멱등 키로 upsert 하는가?',
      '격리(parked) 메시지를 확인·재처리하는 절차가 있는가?',
    ],
    exceptions: {
      conditions:
        '손실이 허용되는 고빈도 센서 원시값(집계 전 샘플)으로 소유 팀이 손실 허용 범위를 명시한 경우',
      process: ADR_PROCESS,
    },
    impacts: {
      organization: '격리 메시지 모니터링과 재처리 담당을 운영 절차에 넣는다.',
      technology: '아웃박스 테이블·릴레이 워커·멱등 싱크 설정이 필요하다.',
      cost: 'DB 쓰기 한 번이 늘지만 실적 누락·중복 보정 비용이 사라진다.',
    },
  },
  {
    key: 'naming',
    area: 'DA',
    common: false,
    name: '토픽·스키마·테이블 이름은 하나의 규칙으로 유도된다',
    statement:
      '토픽 이름은 <스키마>_<테이블>(소문자 snake_case)로 짓고, subject·DLQ·커넥터·적재 테이블 이름은 모두 토픽에서 규칙으로 유도한다.',
    problem:
      '운영 토픽에 pop-eq-plc-topic과 pop_machine_status처럼 하이픈·언더스코어가 섞여 있고, 소유가 POP인 스키마가 mes_ 접두사를 쓰는 등 이름만으로는 적재 위치·소유를 알 수 없다. 토픽마다 변환(SMT) 설정을 따로 두면서 커넥터 설정이 늘어났다.',
    benefits: [
      '토픽 이름만 보고 적재 스키마·테이블을 안다',
      '커넥터·DLQ 설정을 생성기로 만들 수 있다',
      '이름 변환 설정(SMT)이 필요 없다',
    ],
    dos: [
      '토픽: <스키마>_<테이블>(예: mes_curing_press_events) → 적재 테이블 schema.table',
      'subject: {topic}-value, DLQ: <topic>_dlq, 커넥터: <스키마>-<테이블>-sink-connector',
      '접두사(mes_·pop_)는 소유 팀의 DB 스키마와 일치시킨다',
      '규칙이 깨지면 빌드·등록 단계에서 실패시킨다',
    ],
    donts: [
      '하이픈이나 -topic 같은 꼬리말을 새 토픽에 쓰지 않는다',
      'DLQ 이름이 다른 커넥터의 topics.regex에 걸리게 짓지 않는다',
    ],
    checks: [
      '새 토픽 이름이 규칙에 맞고 적재 테이블이 규칙으로 유도되는가?',
      '접두사가 소유 팀과 일치하는가?',
      '규칙 밖 기존 토픽의 이관 계획이 있는가?',
    ],
    exceptions: {
      conditions: '운영 중인 기존 토픽(이관 전까지 유지하되 신규 소비자는 새 토픽으로)',
      process: ADR_PROCESS,
    },
    impacts: {
      organization: 'DA가 이름 규칙의 소유자가 되어 예외를 관리한다.',
      technology: '생성기·계약 관리 플랫폼에 이름 검증을 넣는다.',
      cost: '기존 토픽 이관 시 소비자 전환 작업이 든다.',
    },
  },
  {
    key: 'isolation',
    area: 'TA',
    common: false,
    name: '연계 장애는 한 토픽 밖으로 번지지 않게 한다',
    statement:
      '적재 커넥터는 토픽 하나·테이블 하나 단위로 나누어, 한 계약의 실패가 다른 이벤트 적재를 멈추지 않게 한다.',
    problem:
      '정규식으로 여러 토픽을 묶은 공통 커넥터 하나에서 한 토픽의 스키마 오류가 태스크를 멈추게 해 무관한 이벤트 적재까지 함께 멈췄다. 토픽마다 다른 키·병렬도를 줄 수도 없었다.',
    benefits: [
      '한 계약의 오류가 그 토픽 적재만 멈춘다',
      '토픽별로 pk.fields·tasks.max를 따로 맞출 수 있다',
      '장애 원인 파악이 커넥터 이름만으로 끝난다',
    ],
    dos: [
      '싱크 커넥터는 커넥터 1개 = 토픽 1개 = 테이블 1개로 만든다',
      'errors.tolerance=all과 토픽별 DLQ를 두고 DLQ 적재량을 감시한다',
      'CDC 소스는 반대로 커넥터 1개 = 테이블 N개로 묶어 복제 슬롯 중복을 막는다',
    ],
    donts: ['운영 적재를 정규식 공통 커넥터 하나에 몰아넣지 않는다'],
    checks: [
      '싱크 커넥터가 토픽별로 분리되어 있는가?',
      'DLQ가 파티션·복제 수를 갖춰 만들어졌는가(자동 생성 1파티션·RF=1 금지)?',
    ],
    exceptions: {
      conditions: '구조가 같은 단기 시험 토픽 묶음(운영 전 분리)',
      process: '설계 리뷰에서 범위·기한을 확인한다(ADR 불필요).',
    },
    impacts: {
      organization: '커넥터 수가 늘어 계약 관리 플랫폼에서 일괄 관리한다.',
      technology: 'Kafka Connect 워커 자원과 커넥터 생성 자동화가 필요하다.',
      cost: '커넥터 수만큼 태스크 자원이 늘어난다.',
    },
  },
  {
    key: 'timeseries',
    area: 'DA',
    common: false,
    name: '시계열 데이터는 보존·압축 정책과 함께 만든다',
    statement:
      '설비·검사 시계열 테이블은 하이퍼테이블 청크·압축·보존 기간을 생성 시점에 정하고, 정책 없는 시계열 테이블은 만들지 않는다.',
    problem:
      '센서 이벤트는 하루 수천만 건이 쌓이는데 보존 정책 없이 적재하면 디스크가 예고 없이 찬다. 조회가 느려진 뒤에야 압축·분할을 손대면 운영 중 대량 재작업이 필요하다.',
    benefits: [
      '저장 용량을 예측하고 증설 시점을 계획할 수 있다',
      '최근 데이터 조회 성능이 유지된다',
      '보존 기간이 지난 데이터 파기가 자동으로 이뤄진다',
    ],
    dos: [
      'MES 공정(성형·가류·검사): 청크 7일·30일 뒤 압축·5년 보존을 기본으로 한다',
      'POP 센서: 청크 1일·7일 뒤 압축·1년 보존을 기본으로 한다',
      '압축 segmentby는 설비 코드처럼 카디널리티가 낮은 컬럼을 쓴다',
      '적재 DDL은 생성기가 미리 만들고 커넥터 auto.create는 끈다',
    ],
    donts: ['커넥터 auto.create·auto.evolve에 테이블 생성·변경을 맡기지 않는다'],
    checks: ['시계열 테이블마다 청크·압축·보존 정책이 있는가?', '보존 기간이 업무·법적 보관 요구와 맞는가?'],
    exceptions: {
      conditions: '품질 이력처럼 법적·고객 요구로 영구 보존이 필요한 데이터(별도 아카이브)',
      process: ADR_PROCESS,
    },
    impacts: {
      organization: '데이터 소유 팀이 보존 기간을 승인한다.',
      technology: 'TimescaleDB 정책과 DDL 생성기를 쓴다.',
      cost: '압축으로 저장 비용이 크게 줄어든다.',
    },
  },
]

// ───────────────────────────── 4. ADR ─────────────────────────────

type Tech = string
type AdrSeed = {
  key: string
  area: ArchitectArea
  title: string
  context: string
  drivers: string[]
  options: { name: string; description: string; pros: string[]; cons: string[] }[]
  chosen: number
  rationale: string
  positive: string[]
  negative: string[]
  risks: string[]
  techs: Tech[]
  systems: string[]
  grounds: string[]
  exception?: string
}

const ADRS: AdrSeed[] = [
  {
    key: 'avro',
    area: 'TA',
    title: '공장 이벤트 직렬화는 Avro + Apicurio Registry(ccompat)로 한다',
    context:
      '함평 신공장 MES·POP는 성형·가류·검사·센서 이벤트를 Kafka로 주고받는다. 팀 간 스키마 해석 차이로 적재 오류가 반복되어 계약 기반 직렬화가 필요하다. 레지스트리는 폐쇄망에 직접 설치해야 한다.',
    drivers: ['팀 간 계약 일치', '호환성 자동 검사', '폐쇄망 설치', 'JDBC 싱크와의 호환'],
    options: [
      {
        name: '스키마 없는 JSON',
        description: '',
        pros: ['도입이 쉽다'],
        cons: ['필드 해석이 팀마다 다르다', '호환성 검사 불가'],
      },
      {
        name: 'Protobuf',
        description: '',
        pros: ['작고 빠르다'],
        cons: ['JDBC 싱크·Connect 변환기 생태계가 약하다'],
      },
      {
        name: 'Avro + Apicurio Registry(ccompat v7)',
        description:
          'Confluent 와이어 포맷을 ccompat API로 쓰고, 컨버터는 as-confluent=true·use-id=contentId로 맞춘다',
        pros: ['Connect·JDBC 싱크 표준 경로', '오픈소스로 폐쇄망 설치 가능', '호환성 규칙 강제'],
        cons: ['컨버터 설정 세트를 정확히 맞춰야 한다'],
      },
    ],
    chosen: 2,
    rationale:
      '계약 강제와 Connect 생태계를 모두 만족하고 상용 라이선스 없이 폐쇄망에 설치할 수 있다. ccompat 경로를 쓰므로 .NET·Java 클라이언트가 Confluent 직렬화기를 그대로 쓴다.',
    positive: ['발행·소비·적재가 같은 계약을 본다', '깨지는 변경이 등록 단계에서 막힌다'],
    negative: ['레지스트리가 멈추면 신규 스키마 등록과 적재가 멈춘다'],
    risks: ['Apicurio 동일 콘텐츠 재등록 시 500 오류(우회 로직 유지 필요)'],
    techs: ['Apache Avro', 'Apicurio Registry', 'Apache Kafka'],
    systems: ['금호타이어 MES·POP 이벤트 플랫폼', '금호타이어 이벤트 계약 관리 플랫폼'],
    grounds: ['contract', 'boundary'],
  },
  {
    key: 'outbox',
    area: 'TA',
    title: '운영 POP·MES 워커는 트랜잭셔널 아웃박스로 발행한다',
    context:
      '브로커 롤링 재시작·리더 선출 중 직접 발행이 실패하면 실적 이벤트가 유실된다. 초기에는 프로듀서 쪽 파일 DLQ와 리플레이를 두었으나 파일 관리·재처리가 수작업이었다.',
    drivers: ['무손실', '다중 인스턴스 운영', '재처리 자동화'],
    options: [
      {
        name: '직접 발행 + 지수 백오프 재시도',
        description: '',
        pros: ['단순·저지연'],
        cons: ['프로세스가 죽으면 유실'],
      },
      {
        name: '프로듀서 파일 DLQ + 리플레이',
        description: '',
        pros: ['DB 불필요'],
        cons: ['파일 관리·재처리 수작업', '다중 인스턴스에서 중복'],
      },
      {
        name: 'PostgreSQL 아웃박스 + 릴레이 워커',
        description:
          'kafka_outbox에 INSERT, 릴레이가 FOR UPDATE SKIP LOCKED로 집어 재발행. 10회 실패 시 parked로 격리',
        pros: ['브로커 다운에도 유실 없음', '복제 여러 개를 돌려도 이중 발행 없음'],
        cons: ['DB 쓰기 1회 추가'],
      },
    ],
    chosen: 2,
    rationale:
      '생산 실적은 유실이 허용되지 않는다. 아웃박스는 업무 트랜잭션과 원자적으로 커밋할 수 있고, 클러스터 일시 장애(리더 선출·ISR 축소·토픽 미존재)는 시도 횟수로 세지 않아 롤링 재시작 중에도 멀쩡한 메시지가 격리되지 않는다.',
    positive: ['Kafka 다운 중에도 발행 요청이 보존된다', '발행 이력이 published_at으로 감사된다'],
    negative: ['아웃박스 테이블 정리 주기를 운영해야 한다'],
    risks: ['토픽 이름 오타는 격리 대신 pending 적체로 나타나므로 적체 알림이 필요하다'],
    techs: ['PostgreSQL', '.NET', 'Apache Kafka'],
    systems: ['금호타이어 함평 POP', '금호타이어 함평 MES'],
    grounds: ['lossless', 'state-model', 'failure'],
  },
  {
    key: 'idempotent',
    area: 'DA',
    title: '적재 멱등 키는 (event_id, event_time) 복합 키로 한다',
    context:
      '아웃박스·재시도로 최소 한 번 전달이 되므로 같은 이벤트가 두 번 올 수 있다. 시계열 하이퍼테이블은 시간축 컬럼을 기본 키에 포함해야 한다.',
    drivers: ['중복 적재 방지', '하이퍼테이블 제약 충족'],
    options: [
      {
        name: 'event_id 단일 키',
        description: '',
        pros: ['단순'],
        cons: ['하이퍼테이블 유일 제약에 시간축이 없어 생성 불가'],
      },
      {
        name: '(event_id, event_time) 복합 키 + upsert',
        description: 'pk.mode=record_value, insert.mode=upsert',
        pros: ['재전송 멱등', '하이퍼테이블 호환'],
        cons: ['event_time을 발행 시 고정해야 함'],
      },
    ],
    chosen: 1,
    rationale:
      '두 조건을 모두 만족하는 유일한 대안이다. event_id·event_time은 발행기가 재시도 루프 밖에서 한 번만 정한다.',
    positive: ['재처리·재전송을 안심하고 할 수 있다'],
    negative: ['기존 pk.mode=none 커넥터를 바꿀 때 중복 행 정리가 필요하다'],
    risks: [],
    techs: ['TimescaleDB', 'Kafka Connect'],
    systems: ['금호타이어 생산 시계열 적재 DB'],
    grounds: ['lossless', 'failure', 'timeseries'],
  },
  {
    key: 'regex-sink',
    area: 'TA',
    title: 'MES 이벤트 적재는 정규식 공통 싱크 커넥터 1개로 한다',
    context: 'MES 이벤트 토픽이 늘어나면서 토픽마다 커넥터를 만드는 부담을 줄이고자 했다.',
    drivers: ['설정 단순화', '신규 토픽 자동 수용'],
    options: [
      {
        name: '정규식 공통 커넥터(mes-sink)',
        description: 'topics.regex=mes_.*, RegexRouter로 접두사 제거',
        pros: ['커넥터 1개로 끝'],
        cons: ['한 토픽 오류가 전체를 멈춤'],
      },
      { name: '토픽별 커넥터', description: '', pros: ['장애 격리'], cons: ['커넥터 수 증가'] },
    ],
    chosen: 0,
    rationale: '초기 토픽 수가 적어 운영 단순성을 우선했다.',
    positive: ['신규 토픽이 자동으로 적재된다'],
    negative: ['토픽별 키·병렬도를 줄 수 없다'],
    risks: ['한 계약의 스키마 오류가 모든 MES 적재를 멈출 수 있다'],
    techs: ['Kafka Connect'],
    systems: ['금호타이어 MES·POP 이벤트 플랫폼'],
    grounds: [],
  },
  {
    key: 'avsc-meta',
    area: 'DA',
    title: '토픽·적재 메타는 .avsc의 x-kafka·x-sink 확장 블록에 둔다',
    context: '스키마 우선 생성기가 토픽·키·하이퍼테이블 정책까지 한 파일에서 읽도록 하고자 했다.',
    drivers: ['파일 하나로 생성', '수동 설정 제거'],
    options: [
      {
        name: '.avsc 확장 블록(x-kafka·x-sink·x-contract)',
        description: '',
        pros: ['생성기 입력이 한 파일'],
        cons: ['레지스트리 스키마와 저장소 파일이 달라짐'],
      },
      { name: '별도 설정 파일', description: '', pros: ['스키마 순수'], cons: ['파일 두 개를 맞춰야 함'] },
    ],
    chosen: 0,
    rationale: '발행 라이브러리 단독 운영 단계에서는 파일 하나가 가장 단순했다.',
    positive: ['이벤트별 수동 코드가 사라졌다'],
    negative: ['플랫폼이 계약을 관리하기 시작하면 원천이 둘이 된다'],
    risks: [],
    techs: ['Apache Avro'],
    systems: ['금호타이어 MES·POP 이벤트 플랫폼'],
    grounds: ['contract'],
  },
  {
    key: 'cdc',
    area: 'TA',
    title: 'CDC 소스 커넥터는 DB당 1개로 여러 테이블을 묶는다',
    context:
      '광주 WMS 등 기존 DB 변경을 이벤트로 받으려 Debezium을 쓴다. 싱크와 달리 소스는 커넥터마다 복제 슬롯·로그 리더가 생긴다.',
    drivers: ['원천 DB 부하', '복제 슬롯 관리'],
    options: [
      {
        name: '테이블마다 커넥터',
        description: '',
        pros: ['격리'],
        cons: ['복제 슬롯·로그 리더 중복으로 원천 DB 부하'],
      },
      {
        name: 'DB당 커넥터 1개 = 테이블 N개',
        description:
          'RegexRouter로 토픽 이름을 언더스코어 규칙에 맞추고 ExtractNewRecordState로 봉투를 벗긴다',
        pros: ['원천 부하 최소'],
        cons: ['한 커넥터 장애가 그 DB 전체에 영향'],
      },
    ],
    chosen: 1,
    rationale:
      '원천 운영 DB 부하가 가장 큰 제약이다. 배포 전 사전 점검(CdcPreflight)으로 설정 오류를 막고, 삭제 시 복제 슬롯도 함께 지운다.',
    positive: ['원천 DB 영향 최소화'],
    negative: ['싱크 규칙과 반대라 운영자가 두 규칙을 알아야 한다'],
    risks: ['Oracle·Db2 LUW 드라이버는 라이선스로 이미지에 없어 별도 반입이 필요하다'],
    techs: ['Debezium', 'Kafka Connect'],
    systems: ['금호타이어 광주 WMS', '금호타이어 MES·POP 이벤트 플랫폼'],
    grounds: ['isolation'],
  },
  {
    key: 'soft-delete',
    area: 'TA',
    title: '스키마 레지스트리 subject는 소프트 삭제만 허용한다',
    context:
      '이미 쌓인 메시지는 등록 ID로 스키마를 찾아 역직렬화한다. 영구 삭제하면 과거 메시지를 읽을 수 없다(Apicurio 3.2.6에서 확인).',
    drivers: ['과거 메시지 판독 보장', '오조작 방지'],
    options: [
      { name: '영구 삭제 허용', description: '', pros: ['정리가 깔끔'], cons: ['과거 메시지 역직렬화 불가'] },
      {
        name: '소프트 삭제만 허용',
        description: '',
        pros: ['과거 메시지 보존'],
        cons: ['레지스트리에 비활성 subject가 남음'],
      },
    ],
    chosen: 1,
    rationale:
      '생산 이력 재처리 가능성이 정리 편의보다 중요하다. 레지스트리 삭제 REST API도 운영에서는 막는다.',
    positive: ['재처리·감사 시 과거 이벤트를 항상 읽을 수 있다'],
    negative: [],
    risks: ['운영 레지스트리 삭제 API가 아직 허용 상태 — 설정 변경 필요'],
    techs: ['Apicurio Registry'],
    systems: ['금호타이어 이벤트 계약 관리 플랫폼'],
    grounds: ['contract'],
  },
  {
    key: 'timescale',
    area: 'DA',
    title: '생산 시계열은 TimescaleDB 하이퍼테이블에 적재한다',
    context:
      'POP 센서·MES 공정 이벤트는 시간순으로 대량 적재되고 최근 구간 조회가 대부분이다. AI·분석 저장소는 차기 선정이며 현 단계는 적재까지다.',
    drivers: ['대량 시계열 적재', 'SQL 조회 호환', '보존·압축 자동화'],
    options: [
      {
        name: '일반 PostgreSQL 파티션',
        description: '',
        pros: ['확장 불필요'],
        cons: ['파티션·압축 수동 관리'],
      },
      {
        name: 'TimescaleDB 하이퍼테이블',
        description: '',
        pros: ['청크·압축·보존 정책 내장', 'JDBC 싱크 그대로 사용'],
        cons: ['확장 버전 관리 필요'],
      },
      { name: '전용 시계열 DB', description: '', pros: ['고성능'], cons: ['새 운영 기술·SQL 비호환'] },
    ],
    chosen: 1,
    rationale: 'PostgreSQL 운영 역량을 그대로 쓰면서 정책 기반 보존·압축을 얻는다.',
    positive: ['보존 기간이 지난 데이터가 자동 파기된다'],
    negative: ['커넥터 auto.create를 끄고 DDL을 생성기로 관리해야 한다'],
    risks: [],
    techs: ['TimescaleDB', 'PostgreSQL'],
    systems: ['금호타이어 생산 시계열 적재 DB'],
    grounds: ['timeseries'],
  },
  {
    key: 'lz4',
    area: 'TA',
    title: 'MES 이벤트 압축은 lz4로 한다',
    context: 'GoPop 소비 데몬은 AS/400(PASE)에서 실행될 수 있다. snappy는 네이티브 라이브러리가 필요하다.',
    drivers: ['AS/400 소비 가능', '압축률·CPU'],
    options: [
      { name: 'snappy', description: '', pros: ['보편적'], cons: ['PASE에서 네이티브 라이브러리 문제'] },
      { name: 'lz4', description: '', pros: ['순수 Java 구현 사용 가능', '빠름'], cons: [] },
      { name: '압축 없음', description: '', pros: ['단순'], cons: ['네트워크·저장 증가'] },
    ],
    chosen: 1,
    rationale: '소비 환경 제약을 만족하는 대안 중 성능이 가장 좋다.',
    positive: ['AS/400에서도 같은 토픽을 소비한다'],
    negative: [],
    risks: [],
    techs: ['Apache Kafka', 'IBM Db2 for i'],
    systems: ['금호타이어 함평 MES'],
    grounds: [],
  },
  {
    key: 'profiles',
    area: 'AA',
    title: '함평 MES 백엔드는 한 코드베이스를 web·batch·gopop 실행 모드로 나눈다',
    context:
      'MES는 화면 API, 배치 스케줄러, Kafka 소비 데몬이 같은 도메인 코드를 쓴다. 저장소를 나누면 공통 코드 중복과 버전 불일치가 생긴다.',
    drivers: ['도메인 코드 재사용', '배포 단위 분리', 'WebLogic 배포 제약'],
    options: [
      { name: '저장소 3개', description: '', pros: ['독립 배포'], cons: ['공통 코드 중복'] },
      {
        name: '한 코드베이스 + 실행 프로파일',
        description: 'WebApplication(API)·BatchApplication(XAA5200 기반 스케줄러)·GoPop(소비 데몬)',
        pros: ['도메인 코드 한 벌'],
        cons: ['프로파일별 의존성 관리 필요'],
      },
    ],
    chosen: 1,
    rationale: '도메인 규칙을 한 곳에서 관리하는 이점이 크고, 실행 모드별로 따로 배포할 수 있다.',
    positive: ['배치·데몬이 화면과 같은 검증 규칙을 쓴다'],
    negative: ['한 모드의 의존성 변경이 다른 모드 빌드에 영향'],
    risks: ['배치 모드는 기동되지만 실제 스케줄 잡이 아직 없다'],
    techs: ['Spring Boot', 'Oracle WebLogic', 'MyBatis'],
    systems: ['금호타이어 함평 MES'],
    grounds: ['layers'],
  },
  {
    key: 'wms-oracle',
    area: 'TA',
    title: '광주 WMS Oracle 11g 연계를 한시 유지한다',
    context:
      '함평 MES는 광주 WMS(Oracle 11g)와 재고·출하 데이터를 연계해야 한다. Oracle 11g는 지원이 끝난 버전이지만 WMS 전환은 별도 사업이다.',
    drivers: ['신공장 일정', 'WMS 전환 사업 미확정'],
    options: [
      { name: 'WMS 전환까지 기다림', description: '', pros: ['기준선 준수'], cons: ['신공장 가동 지연'] },
      {
        name: '조회 전용 연계로 한시 유지',
        description: 'MES는 조회 datasource만 쓰고, CDC로 이벤트화를 준비',
        pros: ['일정 준수'],
        cons: ['지원 종료 DB 의존'],
      },
    ],
    chosen: 1,
    rationale: '가동 일정이 우선이며, 쓰기 연계 없이 조회만 하고 CDC 전환을 준비해 위험을 줄인다.',
    positive: ['신공장 일정을 지킨다'],
    negative: ['구버전 드라이버(ojdbc8) 유지'],
    risks: ['WMS 전환이 늦어지면 예외가 장기화된다'],
    techs: ['Oracle Database'],
    systems: ['금호타이어 광주 WMS', '금호타이어 함평 MES'],
    grounds: [],
    exception:
      '광주 WMS 전환 사업 확정 전까지 조회 전용으로 한시 유지한다(2027년 12월까지, 이후 CDC 이벤트 연계로 대체)',
  },
  {
    key: 'local-llm',
    area: 'AA',
    title: '이벤트 계약 자연어 질의는 로컬 LLM(Ollama)을 기본으로 한다',
    context:
      '계약 관리 플랫폼에 "이 필드를 쓰는 토픽은?" 같은 자연어 질의를 넣는다. 스키마 카탈로그와 생산 데이터는 외부로 나가면 안 된다.',
    drivers: ['데이터 외부 반출 금지', '폐쇄망 운영'],
    options: [
      { name: '외부 상용 LLM API', description: '', pros: ['품질 높음'], cons: ['카탈로그 외부 전송'] },
      {
        name: '로컬 LLM(Ollama) 기본, 외부는 시험용',
        description: '',
        pros: ['데이터가 사내에 남음'],
        cons: ['GPU 자원·품질 한계'],
      },
    ],
    chosen: 1,
    rationale: '반출 금지 요건이 품질보다 우선한다. 외부 모델은 비운영 시험에서만 쓴다.',
    positive: ['카탈로그가 사내에만 머문다'],
    negative: ['답변 품질이 외부 모델보다 낮을 수 있다'],
    risks: [],
    techs: ['Ollama'],
    systems: ['금호타이어 이벤트 계약 관리 플랫폼'],
    grounds: [],
  },
]

/** [대체될 ADR 키, 새 ADR] */
const SUPERSEDES: [string, AdrSeed][] = [
  [
    'regex-sink',
    {
      key: 'per-topic-sink',
      area: 'TA',
      title: '적재 커넥터는 커넥터 1개 = 토픽 1개 = 테이블 1개로 한다',
      context:
        '정규식 공통 커넥터(mes-sink)에서 한 토픽의 스키마 오류가 태스크를 멈춰 무관한 이벤트 적재까지 멈췄다. 토픽별로 키·병렬도도 줄 수 없었다.',
      drivers: ['장애 격리', '토픽별 설정', '원인 파악 속도'],
      options: [
        { name: '정규식 공통 커넥터 유지', description: '', pros: ['설정 단순'], cons: ['장애 전파'] },
        {
          name: '토픽별 커넥터',
          description: '<스키마>-<테이블>-sink-connector, 토픽별 DLQ',
          pros: ['장애 격리', '토픽별 pk.fields·tasks.max'],
          cons: ['커넥터 수 증가(플랫폼이 생성·관리)'],
        },
      ],
      chosen: 1,
      rationale:
        '운영 POP 커넥터 8개에서 이미 이 방식을 쓰고 있고, 커넥터 생성은 계약 관리 플랫폼이 자동화한다.',
      positive: ['한 계약 오류가 그 토픽에만 머문다'],
      negative: ['Connect 워커 태스크 자원이 늘어난다'],
      risks: ['기존 mes-sink DLQ(dlt.mes_sink)가 RF=1이라 이관 전까지 유실 위험'],
      techs: ['Kafka Connect'],
      systems: ['금호타이어 MES·POP 이벤트 플랫폼'],
      grounds: ['isolation', 'naming'],
    },
  ],
  [
    'avsc-meta',
    {
      key: 'contract-db',
      area: 'DA',
      title: '토픽·적재 운영 메타는 계약 관리 플랫폼 DB가 소유하고 .avsc는 순수 Avro로 둔다',
      context:
        '계약 관리 플랫폼이 스키마 변경 승인·커넥터 생성을 맡으면서, .avsc 확장 블록과 플랫폼 DB에 메타가 이중으로 생겼다. 레지스트리에는 확장 블록이 실리지 않아 등록 스키마와 저장소 파일이 달랐다.',
      drivers: ['원천 단일화', '플랫폼 저장 = 레지스트리 등록'],
      options: [
        { name: '확장 블록 유지', description: '', pros: ['생성기 변경 없음'], cons: ['원천 이중화'] },
        {
          name: '플랫폼 DB(contract·contract_sink)가 메타 소유',
          description: '',
          pros: ['레지스트리와 저장본이 항상 같음', '변경 이력·감사'],
          cons: ['생성기가 플랫폼 API를 읽어야 함'],
        },
      ],
      chosen: 1,
      rationale: '스키마 변경 승인과 커넥터 설정을 같은 곳에서 감사하려면 메타의 원천이 플랫폼이어야 한다.',
      positive: ['스키마·커넥터 변경이 한 승인 흐름에 묶인다'],
      negative: ['발행 라이브러리의 생성기를 플랫폼 연동으로 바꿔야 한다'],
      risks: [],
      techs: ['Apache Avro', 'PostgreSQL'],
      systems: ['금호타이어 이벤트 계약 관리 플랫폼'],
      grounds: ['contract', 'boundary'],
    },
  ],
]

// ───────────────────────────── 5. 시스템·프로젝트 ─────────────────────────────

const SYSTEMS: { name: string; aliases: string[] }[] = [
  { name: '금호타이어 함평 MES', aliases: ['함평 MES', 'KHP MES'] },
  { name: '금호타이어 함평 POP', aliases: ['함평 POP'] },
  { name: '금호타이어 MES·POP 이벤트 플랫폼', aliases: ['금호 Kafka 플랫폼'] },
  { name: '금호타이어 이벤트 계약 관리 플랫폼', aliases: ['스키마 관리 플랫폼', 'SRM'] },
  { name: '금호타이어 생산 시계열 적재 DB', aliases: ['kumhotire_mes'] },
  { name: '금호타이어 MES 배치 컨트롤타워', aliases: ['mes-tire-pop-batch'] },
  { name: '금호타이어 광주 WMS', aliases: ['광주 WMS'] },
]

const PROJECTS: {
  code: string
  name: string
  description: string
  phase: 'planning' | 'analysis' | 'design' | 'build' | 'test' | 'transition' | 'operation'
  status: 'active' | 'closed'
  starts: number
  ends: number | null
  lead: keyof typeof PEOPLE
  pm: keyof typeof PEOPLE
  systems: string[]
  plan: Record<string, number>
}[] = [
  {
    code: 'KHP',
    name: '금호타이어 함평공장 MES·POP 구축',
    description:
      '함평 신공장의 MES(AS/400 DB2·React·WebLogic)와 POP 설비 수집을 구축하고, 생산 이벤트를 Kafka로 발행해 시계열 DB에 적재한다.',
    phase: 'build',
    status: 'active',
    starts: -210,
    ends: 150,
    lead: 'ta',
    pm: 'pm',
    systems: [
      '금호타이어 함평 MES',
      '금호타이어 함평 POP',
      '금호타이어 생산 시계열 적재 DB',
      '금호타이어 광주 WMS',
    ],
    plan: { 착수: -180, 설계: -70, '오픈 전': 75 },
  },
  {
    code: 'KEP',
    name: '금호타이어 이벤트 스트리밍 플랫폼 구축',
    description:
      'KRaft 기반 Kafka 4.3 클러스터(컨트롤러 3·브로커 3), Kafka Connect, Apicurio Registry, 모니터링을 폐쇄망에 구축한다.',
    phase: 'operation',
    status: 'active',
    starts: -320,
    ends: 30,
    lead: 'ta2',
    pm: 'platform',
    systems: ['금호타이어 MES·POP 이벤트 플랫폼'],
    plan: { 착수: -300, 설계: -220, '오픈 전': -150 },
  },
  {
    code: 'SRM',
    name: '금호타이어 이벤트 계약 관리 플랫폼 구축',
    description:
      '스키마 변경 승인(4-eyes)·호환성 검사·커넥터 생성·계약 준수 검사를 하나로 묶는 사내 계약 관리 플랫폼을 만든다.',
    phase: 'test',
    status: 'active',
    starts: -150,
    ends: 45,
    lead: 'ta2',
    pm: 'platform',
    systems: ['금호타이어 이벤트 계약 관리 플랫폼'],
    plan: { 착수: -130, 설계: -50, '오픈 전': 20 },
  },
  {
    code: 'BAT',
    name: '금호타이어 MES 배치 컨트롤타워 구축',
    description: 'MES·POP 배치를 등록·실행·추적·통보하는 배치 플랫폼(Spring Batch 5)을 만든다.',
    phase: 'design',
    status: 'active',
    starts: -40,
    ends: 160,
    lead: 'aa',
    pm: 'pm',
    systems: ['금호타이어 MES 배치 컨트롤타워'],
    plan: { 착수: -25, 설계: 12, '오픈 전': 130 },
  },
]

// ───────────────────────────── 실행 ─────────────────────────────

async function seedContent(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] })
  try {
    const db = app.get(Database, { strict: false }).client
    const subjects = app.get<SubjectReader>(SUBJECT_READER, { strict: false })
    const load = async (id: string): Promise<Subject> => {
      const subject = await subjects.load(id)
      if (!subject) throw new Error('사용자를 읽지 못했다')
      return subject
    }
    const adminRow = await db.roleAssignment.findFirstOrThrow({ where: { role: 'admin', revokedAt: null } })
    const admin = await load(adminRow.userId)

    // 사람
    const ids = {} as Record<keyof typeof PEOPLE, string>
    for (const [k, p] of Object.entries(PEOPLE) as [keyof typeof PEOPLE, Person][])
      ids[k] = await ensurePerson(db, p, admin.userId)
    const who = {} as Record<keyof typeof PEOPLE, Subject>
    for (const k of Object.keys(ids) as (keyof typeof PEOPLE)[]) who[k] = await load(ids[k])
    log(`사람 ${Object.keys(PEOPLE).length}명(seed-kh-*@example.com)`)

    const lockOf = async (code: string, versionNo: number) =>
      `"${(await db.artifactVersion.findFirstOrThrow({ where: { artifact: { code }, versionNo } })).version}"`

    // 원칙
    const principleWriter = app.get(PrincipleWriter, { strict: false })
    const principleReview = app.get(PrincipleReview, { strict: false })
    const prn = new Map<string, string>()
    for (const { key, area, common, name, ...body } of PRINCIPLES) {
      const [author, reviewer] = common
        ? [who.commonTa, who.commonTa2]
        : area === 'AA'
          ? [who.aa, who.aa2]
          : [who.ta, who.ta2]
      const { code } = await principleWriter.create(author, {
        area,
        name,
        scope: common ? { kind: 'common' } : { kind: 'divisions', codes: ['LOG'] },
        ...body,
      })
      await principleReview.request(author, code, 1, undefined, [reviewer.userId])
      await principleReview.decide(reviewer, code, 1, { decision: 'approve' })
      prn.set(key, `${code}@v1`)
    }
    log(`원칙 ${prn.size}개 승인: ${[...prn.values()].join(' ')}`)

    // 기준선
    const techs = new Map(
      (await db.technology.findMany({ where: { mergedIntoId: null } })).map((t) => [t.name, t]),
    )
    const techOf = (name: string) => {
      const tech = techs.get(name)
      if (!tech) throw new Error(`기술 없음: ${name}`)
      return tech
    }
    const item = (name: string, level: Level, extra: Partial<ItemInput> = {}): ItemInput => {
      const tech = techOf(name)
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
    const baselineWriter = app.get(BaselineWriter, { strict: false })
    const baselineReview = app.get(BaselineReview, { strict: false })
    const publishBaseline = async (
      author: Subject,
      reviewer: Subject,
      input: {
        name: string
        scope: { kind: 'common' } | { kind: 'divisions'; codes: 'LOG'[] }
        overview: string
        items: ItemInput[]
        grounds: string[]
        base?: string
      },
    ) => {
      const { code } = await baselineWriter.create(author, {
        area: 'TA',
        name: input.name,
        scope: input.scope,
      })
      await baselineWriter.saveDraft(author, code, 1, await lockOf(code, 1), {
        name: input.name,
        scope: input.scope,
        overview: input.overview,
        items: input.items,
        grounds: input.grounds,
        base: input.base ?? null,
      })
      await baselineReview.request(author, code, 1, undefined, [reviewer.userId])
      await baselineReview.decide(reviewer, code, 1, { decision: 'approve', acknowledgeUnresolved: true })
      return code
    }
    const p = (key: string) => {
      const c = prn.get(key)
      if (!c) throw new Error(`원칙 없음: ${key}`)
      return c
    }
    const commonBsl = await publishBaseline(who.commonTa, who.commonTa2, {
      name: 'TI 공통 플랫폼 기준선',
      scope: { kind: 'common' },
      overview:
        '전 부문 신규·변경 시스템의 **런타임·DB·관측** 표준이다. 고객사·부문 기준선은 이 기준선을 기반으로 달라지는 항목만 적는다.',
      grounds: [p('secrets'), p('transport'), p('layers')],
      items: [
        item('Rocky Linux', 'standard', { minVersion: '9', description: '폐쇄망 설치 표준 OS' }),
        item('CentOS', 'sunset', {
          sunsetOn: '2027-06-30',
          replacementNo: 1,
          description: 'EOL. Rocky Linux로 전환',
        }),
        item('Java', 'standard', { minVersion: '21', description: '가상 스레드 사용 가능 LTS' }),
        item('Java', 'prohibited', { maxVersion: '8', replacementNo: 3 }),
        item('Spring Boot', 'standard', { minVersion: '3.5' }),
        item('PostgreSQL', 'standard', { minVersion: '16' }),
        item('Oracle Database', 'allowed', { minVersion: '19', description: '신규 도입은 ADR 필요' }),
        item('Oracle Database', 'sunset', {
          maxVersion: '11',
          sunsetOn: '2027-12-31',
          replacementNo: 7,
          description: '지원 종료 버전. 조회 연계만 한시 허용',
        }),
        item('Apache Kafka', 'standard', { minVersion: '3.7', description: 'KRaft 모드' }),
        item('Prometheus', 'standard'),
        item('Grafana', 'standard'),
        item('OpenTelemetry', 'assess', { description: '분산 추적 표준 후보' }),
        item('HashiCorp Vault', 'assess', { description: '시크릿 저장소 후보' }),
        item('React', 'standard', { minVersion: '19' }),
      ],
    })
    const kumhoBsl = await publishBaseline(who.ta, who.ta2, {
      name: '금호타이어 MES·이벤트 스트리밍 기준선',
      scope: { kind: 'divisions', codes: ['LOG'] },
      overview: [
        '금호타이어 함평 신공장 MES·POP와 **이벤트 스트리밍 플랫폼**에 적용한다.',
        '',
        '- Kafka 토픽: RF=3 · `min.insync.replicas=2` · `acks=all` · 멱등 프로듀서 · `auto.create.topics.enable=false`',
        '- 보안: SASL/SCRAM-SHA-512 + TLS, ACL 기본 거부, 애플리케이션별 계정(app-mes·app-pop)',
        '- 계약: Avro 스키마 우선, 호환성 FULL(공정 이벤트)·BACKWARD(설비 범용), 신규 필드 기본값 필수',
        '- 적재: 커넥터 1개 = 토픽 1개 = 테이블 1개, `auto.create=false`, upsert + (event_id, event_time)',
      ].join('\n'),
      base: `${commonBsl}@v1`,
      grounds: [p('contract'), p('lossless'), p('naming'), p('isolation'), p('timeseries')],
      items: [
        item('Apache Kafka', 'standard', {
          minVersion: '4.0',
          description: '운영 4.3.1(KRaft, 컨트롤러·브로커 분리)',
        }),
        item('Kafka Connect', 'standard', { minVersion: '4.0', description: '분산 모드 3노드' }),
        item('Apicurio Registry', 'standard', {
          minVersion: '3.2',
          description: 'ccompat v7, 컨버터 as-confluent=true·use-id=contentId',
        }),
        item('Apache Avro', 'standard', { minVersion: '1.11' }),
        item('Debezium', 'allowed', { description: 'CDC 소스는 DB당 커넥터 1개' }),
        item('TimescaleDB', 'standard', { description: '청크·압축·보존 정책 필수' }),
        item('IBM Db2 for i', 'allowed', { description: '함평 MES 메인 DB. 신규 연계는 조회 전용' }),
        item('.NET', 'standard', { minVersion: '8', description: 'POP 발행 라이브러리' }),
        item('Oracle WebLogic', 'allowed', { minVersion: '15', description: 'MES WAS' }),
        item('MyBatis', 'allowed', { minVersion: '3.0' }),
        item('Spring Batch', 'standard', { minVersion: '5.2' }),
        item('SigNoz', 'assess', { description: 'k8s·애플리케이션 추적 시범' }),
        item('Ollama', 'assess', { description: '사내 데이터 질의용 로컬 LLM' }),
      ],
    })
    log(`기준선: ${commonBsl}(공통) · ${kumhoBsl}(금호, 기반 ${commonBsl})`)
    // 기본 평가표는 승인된 원칙·기준선을 근거로 인용하므로 기준선 뒤에 넣는다
    run('seed:compliance')

    // 시스템
    const systemService = app.get(SystemService, { strict: false })
    const systemIds = new Map<string, string>()
    for (const s of SYSTEMS)
      systemIds.set(
        s.name,
        (await systemService.create(admin, { name: s.name, aliases: s.aliases, divisionCode: 'LOG' })).id,
      )
    const sys = (name: string) => {
      const id = systemIds.get(name)
      if (!id) throw new Error(`시스템 없음: ${name}`)
      return id
    }
    log(`시스템 ${systemIds.size}개`)

    // ADR
    const adrWriter = app.get(AdrWriter, { strict: false })
    const adrReview = app.get(AdrReview, { strict: false })
    const adrViews = app.get(AdrViews, { strict: false })
    const workflow = app.get(ReviewWorkflow, { strict: false })
    const pair = (area: ArchitectArea): [Subject, Subject] =>
      area === 'AA' ? [who.aa, who.aa2] : [who.ta, who.ta2]
    const bodyOf = (a: AdrSeed, supersedes: string[] = []): AdrDraftChange => ({
      title: a.title,
      scope: { kind: 'divisions', codes: ['LOG'] },
      context: a.context,
      drivers: a.drivers,
      options: a.options,
      decision: { optionKey: `index:${a.chosen}`, rationale: a.rationale },
      consequences: { positive: a.positive, negative: a.negative, risks: a.risks },
      technologyIds: a.techs.map((t) => techOf(t).id),
      systemIds: a.systems.map(sys),
      grounds: a.grounds.map(p),
      supersedes,
    })
    const approveAdr = async (a: AdrSeed, code: string) => {
      const [author, reviewer] = pair(a.area)
      const candidates = await workflow.candidates('ADR', author, code, 1)
      const view = await adrViews.version(author, code, 1)
      const needed = new Set(view.conformance.map((c) => `${c.citation.split('@')[0]} — ${c.requirement}`))
      const reviewers = [reviewer.userId]
      for (const label of needed) {
        const meets = candidates.find((c) => c.meets.includes(label))
        if (meets && !reviewers.includes(meets.userId)) reviewers.push(meets.userId)
      }
      await adrReview.request(
        author,
        code,
        1,
        undefined,
        reviewers,
        needed.size > 0 ? a.exception : undefined,
      )
      for (const id of reviewers)
        await adrReview.decide(await load(id), code, 1, { decision: 'approve', acknowledgeUnresolved: true })
    }
    const adr = new Map<string, string>()
    for (const a of ADRS) {
      const [author] = pair(a.area)
      const { code } = await adrWriter.create(author, {
        area: a.area,
        title: a.title,
        scope: { kind: 'divisions', codes: ['LOG'] },
      })
      await adrWriter.saveDraft(author, code, 1, await lockOf(code, 1), bodyOf(a))
      await approveAdr(a, code)
      adr.set(a.key, code)
    }
    for (const [oldKey, next] of SUPERSEDES) {
      const old = adr.get(oldKey)
      if (!old) throw new Error(`ADR 없음: ${oldKey}`)
      const [author] = pair(next.area)
      const { code } = await adrWriter.supersedeDraft(author, old)
      await adrWriter.saveDraft(author, code, 1, await lockOf(code, 1), bodyOf(next, [old]))
      await approveAdr(next, code)
      adr.set(next.key, code)
    }
    // 검토 중인 초안 1건(결재함 시연)
    const pendingAdr: AdrSeed = {
      key: 'tls-listener',
      area: 'TA',
      title: '운영 클라이언트를 TLS 리스너(9094)로 전환한다',
      context:
        '운영 클라이언트가 평문 리스너(9092, SASL_PLAINTEXT)를 쓰고 있다. TLS 리스너는 구성돼 있으나 브로커 FQDN이 DNS에 없어 쓰지 못한다.',
      drivers: ['자격 증명 도청 방지', '보안 점검 지적 해소'],
      options: [
        { name: '현행 유지', description: '', pros: ['변경 없음'], cons: ['평문 자격 증명'] },
        {
          name: 'DNS 등록 후 TLS 전환, 평문 리스너는 기한 후 폐쇄',
          description: '',
          pros: ['원칙 준수'],
          cons: ['전 클라이언트 설정 변경'],
        },
      ],
      chosen: 1,
      rationale: '전송 구간 암호화 원칙을 지키고, 클라이언트 전환 기간을 두어 생산 중단 없이 바꾼다.',
      positive: ['평문 자격 증명 노출 제거'],
      negative: ['클라이언트별 truststore 배포 필요'],
      risks: ['설비 단말 일부가 TLS 미지원일 수 있음'],
      techs: ['Apache Kafka'],
      systems: ['금호타이어 MES·POP 이벤트 플랫폼', '금호타이어 함평 POP'],
      grounds: ['transport'],
    }
    {
      const { code } = await adrWriter.create(who.ta, {
        area: 'TA',
        title: pendingAdr.title,
        scope: { kind: 'divisions', codes: ['LOG'] },
      })
      await adrWriter.saveDraft(who.ta, code, 1, await lockOf(code, 1), bodyOf(pendingAdr))
      await adrReview.request(who.ta, code, 1, undefined, [who.ta2.userId])
      adr.set(pendingAdr.key, code)
    }
    log(`ADR ${adr.size}건(대체 2건, 검토 중 1건)`)

    // 리뷰(게이트)
    const reviewWriter = app.get(ReviewWriter, { strict: false })
    const revReview = app.get(RevReview, { strict: false })
    const reviewViews = app.get(ReviewViews, { strict: false })
    const findings = app.get(FindingsService, { strict: false })
    const gates = await db.reviewGate.findMany({ where: { active: true }, orderBy: { sortOrder: 'asc' } })
    const cycles = new Map<string, string>()
    const createReview = async (
      delivery: Subject,
      systemName: string,
      cycleName: string,
      gateIndex: number,
    ) => {
      const gate = gates[gateIndex]
      if (!gate) throw new Error('게이트 없음')
      const key = `${systemName}:${cycleName}`
      const cycleId = cycles.get(key)
      const { code } = await reviewWriter.create(delivery, {
        systemId: sys(systemName),
        gateId: gate.id,
        projectCode: undefined,
        ...(cycleId ? { cycleId } : { newCycle: { name: cycleName } }),
      })
      if (!cycleId)
        cycles.set(key, (await db.review.findFirstOrThrow({ where: { artifact: { code } } })).cycleId)
      return code
    }
    const fillReview = async (delivery: Subject, code: string, summary: string, techNames: string[]) => {
      const v = await reviewViews.versionView(delivery, code, 1)
      await reviewWriter.saveDraft(delivery, code, 1, v.etag, {
        title: v.title,
        summary,
        technologyIds: techNames.map((t) => techOf(t).id),
        links: [{ name: '아키텍처 설계서', url: 'https://wiki.example.com/kumho/khp/architecture' }],
        answers: v.checklist.items.map((i) => ({
          itemNo: i.no,
          answer: 'met',
          note: '',
          evidence: i.evidenceRequired
            ? [{ name: '설계 산출물', url: 'https://wiki.example.com/kumho/khp/evidence' }]
            : [],
        })),
        grounds: [],
      })
    }
    const requestReview = (delivery: Subject, code: string) =>
      revReview.request(delivery, code, 1, undefined, [
        { order: 1, userId: who.ta.userId },
        { order: 2, userId: who.aa.userId },
      ])
    const approveReview = (by: Subject, code: string, result?: 'pass' | 'conditional') =>
      revReview.decide(by, code, 1, {
        decision: 'approve',
        acknowledgeUnresolved: true,
        ...(result ? { extra: result } : {}),
      })
    const addFinding = (
      code: string,
      by: Subject,
      assignee: Subject,
      title: string,
      body: string,
      severity: 'high' | 'medium' | 'low',
      due: number,
    ) =>
      findings.create(by, code, {
        title,
        body,
        severity,
        assigneeId: assignee.userId,
        dueOn: isoDay(due),
        grounds: [],
        checklistItemNos: [1],
      })

    const khpCycle = '2026 함평 신공장'
    const khpKickoff = await createReview(who.pm, '금호타이어 함평 MES', khpCycle, 0)
    await fillReview(
      who.pm,
      khpKickoff,
      '함평 신공장 MES를 **AS/400 DB2** 메인 DB 위에 React·Spring Boot(WebLogic 15)로 구축하고, 공정 이벤트(성형·가류·검사)는 Kafka로 발행한다. 광주 WMS·HR과 연계한다.',
      ['Spring Boot', 'React', 'IBM Db2 for i', 'Oracle WebLogic'],
    )
    await requestReview(who.pm, khpKickoff)
    await approveReview(who.ta, khpKickoff)
    await approveReview(who.aa, khpKickoff, 'pass')

    const khpDesign = await createReview(who.pm, '금호타이어 함평 MES', khpCycle, 1)
    await fillReview(
      who.pm,
      khpDesign,
      'MES 백엔드는 web·batch·gopop 실행 모드로 나누고, 웹 이벤트는 Avro로 발행해 TimescaleDB에 적재한다. 광주 WMS는 조회 전용 연계.',
      ['Spring Boot', 'Apache Kafka', 'Apache Avro', 'TimescaleDB', 'Oracle Database'],
    )
    await requestReview(who.pm, khpDesign)
    const jasypt = await addFinding(
      khpDesign,
      who.ta,
      who.pm,
      '설정 암호화 알고리즘이 PBEWithMD5AndDES(NoIv)',
      '폐기 알고리즘이라 암호화로 인정할 수 없다. PBKDF2 + AES 계열과 IV 생성기로 바꾸고 기존 ENC() 값을 재암호화한다.',
      'high',
      -10,
    )
    await addFinding(
      khpDesign,
      who.ta,
      who.pm,
      '광주 WMS Oracle 11g 연계의 전환 계획 부재',
      '지원 종료 DB 의존이다. 조회 전용을 유지하고 CDC 이벤트 연계로 바꾸는 일정을 설계서에 적는다.',
      'medium',
      40,
    )
    await approveReview(who.ta, khpDesign)
    await addFinding(
      khpDesign,
      who.aa,
      who.pm,
      '배치 모드에 실제 스케줄 잡이 없음',
      'batch 프로파일은 기동되지만 XAA5200 등록 잡이 비어 있다. 배치 컨트롤타워와의 역할 분담을 정한다.',
      'low',
      60,
    )
    await approveReview(who.aa, khpDesign, 'conditional')
    if (jasypt)
      await findings.transition(who.pm, khpDesign, jasypt.no, {
        action: 'resolve',
        note: 'PBEWITHHMACSHA512ANDAES_256 + RandomIvGenerator로 바꾸고 운영 ENC() 값을 재암호화했습니다',
        evidence: [{ name: '변경 내역', url: 'https://git.example.com/kumho/khp/merge_requests/118' }],
      })

    const khpLaunch = await createReview(who.pm, '금호타이어 함평 MES', khpCycle, 2)
    await fillReview(who.pm, khpLaunch, '오픈 전 점검 — 성능 시험·복구 훈련 진행 중', ['Spring Boot'])

    const popKickoff = await createReview(who.pm, '금호타이어 함평 POP', khpCycle, 0)
    await fillReview(
      who.pm,
      popKickoff,
      'POP 설비(PLC·RFID·상태·LTA1020/1030 검사)를 .NET 발행 라이브러리로 Kafka에 올리고 커넥터로 적재한다.',
      ['.NET', 'Apache Kafka', 'Kafka Connect'],
    )
    await requestReview(who.pm, popKickoff)
    await addFinding(
      popKickoff,
      who.ta,
      who.pm,
      '운영 POP 커넥터가 pk.mode=none + insert',
      '재전송 시 중복 적재된다. (event_id, event_time) 복합 키 upsert로 바꾸고 기존 중복 행 정리 계획을 세운다.',
      'high',
      14,
    )
    await addFinding(
      popKickoff,
      who.ta,
      who.pm,
      '토픽 이름 규칙 혼재(pop-eq-plc-topic / pop_machine_status)',
      '신규 토픽은 <스키마>_<테이블> 규칙으로 만들고 기존 토픽 이관 계획을 낸다.',
      'medium',
      45,
    )
    await approveReview(who.ta, popKickoff)

    const kepCycle = '2026 플랫폼 구축'
    const kepKickoff = await createReview(who.platform, '금호타이어 MES·POP 이벤트 플랫폼', kepCycle, 0)
    await fillReview(
      who.platform,
      kepKickoff,
      'Kafka 4.3.1 KRaft(컨트롤러 3·브로커 3), Connect 3, Apicurio Registry 3.2.6, Prometheus·Grafana를 Rocky Linux 10 VM에 구축한다.',
      ['Apache Kafka', 'Kafka Connect', 'Apicurio Registry', 'Rocky Linux', 'Prometheus', 'Grafana'],
    )
    await requestReview(who.platform, kepKickoff)
    await approveReview(who.ta, kepKickoff)
    await approveReview(who.aa, kepKickoff, 'pass')
    const kepDesign = await createReview(who.platform, '금호타이어 MES·POP 이벤트 플랫폼', kepCycle, 1)
    await fillReview(
      who.platform,
      kepDesign,
      'RF=3·min.insync.replicas=2, SASL/SCRAM + ACL, 토픽 사전 생성. 컨트롤러 리스너·평문 리스너 정리는 후속.',
      ['Apache Kafka', 'Apicurio Registry'],
    )
    await requestReview(who.platform, kepDesign)
    await addFinding(
      kepDesign,
      who.ta,
      who.platform,
      '운영 클라이언트가 평문 리스너(9092 SASL_PLAINTEXT) 사용',
      'TLS 리스너(9094)가 있으나 FQDN 미등록으로 쓰지 못한다. DNS 등록 후 전환 계획(ADR 검토 중)을 확정한다.',
      'high',
      21,
    )
    await addFinding(
      kepDesign,
      who.ta,
      who.platform,
      '컨트롤러 리스너가 PLAINTEXT·무인증',
      '방화벽만으로 통제된다. 컨트롤러 채널에도 인증을 적용한다.',
      'high',
      30,
    )
    await addFinding(
      kepDesign,
      who.ta,
      who.platform,
      'mes-sink DLQ(dlt.mes_sink)가 RF=1, 자동 생성 DLQ는 1파티션',
      'DLQ도 RF=3·파티션 3으로 사전 생성한다.',
      'medium',
      30,
    )

    const srmKickoff = await createReview(who.platform, '금호타이어 이벤트 계약 관리 플랫폼', '2026 1차', 0)
    await fillReview(
      who.platform,
      srmKickoff,
      '스키마 변경 승인(4-eyes)·호환성 검사·커넥터 생성·계약 준수 검사를 Spring Boot 4(헥사고날)와 Next.js로 만든다.',
      ['Spring Boot', 'Next.js', 'PostgreSQL', 'Apicurio Registry'],
    )
    await requestReview(who.platform, srmKickoff)
    await revReview.decide(who.ta, srmKickoff, 1, {
      decision: 'reject',
      comment:
        '다중 인스턴스에서 로그인 시도 제한이 인메모리라 느슨해집니다. 공유 저장소 방식과 SSO 연동 계획을 넣어 다시 요청해 주세요.',
      acknowledgeUnresolved: true,
    })
    log(
      '리뷰: 함평 MES 착수 통과·설계 조건부 통과·오픈 전 작성 중, POP 착수 결재 중, 플랫폼 착수 통과·설계 결재 중, 계약 플랫폼 착수 반려',
    )

    // 컴플라이언스
    const campaigns = app.get(CampaignsService, { strict: false })
    const views = app.get(AssessmentViews, { strict: false })
    const selfChecks = app.get(SelfCheckWriter, { strict: false })
    const judgments = app.get(JudgmentWriter, { strict: false })
    const actions = app.get(ActionsService, { strict: false })
    const cmpReview = app.get(ComplianceReview, { strict: false })
    const template = await db.complianceTemplate.findFirstOrThrow({ where: { active: true } })
    const targets: [string, Subject][] = [
      ['금호타이어 MES·POP 이벤트 플랫폼', who.platform],
      ['금호타이어 함평 POP', who.pm],
      ['금호타이어 광주 WMS', who.pm],
      ['금호타이어 생산 시계열 적재 DB', who.platform],
    ]
    const { id: campaignId } = await campaigns.create(who.ta, {
      name: '2026 하반기 금호타이어 운영 시스템 점검',
      dueOn: isoDay(25),
      templateId: template.id,
      divisionCodes: ['LOG'],
      targets: targets.map(([name, checker]) => ({
        systemId: sys(name),
        assessorId: who.ta.userId,
        selfCheckerId: checker.userId,
      })),
    })
    await campaigns.start(who.ta, campaignId)
    const rows = await db.complianceAssessment.findMany({
      where: { campaignId },
      select: { systemId: true, artifact: { select: { code: true } } },
    })
    const assessment = (name: string) => {
      const code = rows.find((r) => r.systemId === sys(name))?.artifact.code
      if (!code) throw new Error(`평가 없음: ${name}`)
      return code
    }
    const selfDone = async (checker: Subject, code: string) => {
      const v = await views.versionView(checker, code, 1)
      await selfChecks.saveSelfCheck(checker, code, 1, v.etag, {
        items: v.items.map((i) => ({
          key: i.key,
          self: {
            answer: 'met' as const,
            note: '',
            links: i.evidenceRequired
              ? [{ name: '운영 매뉴얼', url: 'https://wiki.example.com/kumho/kafka-manual' }]
              : [],
            citations: [],
          },
        })),
      })
      await selfChecks.submitSelfCheck(checker, code, 1)
    }
    type Verdict = { value: 'noncompliant' | 'exception'; note: string; action?: string; reason?: string }
    const judge = async (code: string, checker: Subject, overrides: Record<string, Verdict>) => {
      const v = await views.versionView(who.ta, code, 1)
      await judgments.saveJudgment(who.ta, code, 1, v.etag, {
        items: v.items.map((i) => {
          const o = overrides[i.key]
          return {
            key: i.key,
            judgment: { value: o?.value ?? 'compliant', note: o?.note ?? '', citations: [] },
            ...(o?.value === 'exception'
              ? { exception: { kind: 'own' as const, reason: o.reason ?? o.note, expiresOn: isoDay(120) } }
              : {}),
          }
        }),
      })
      for (const [key, o] of Object.entries(overrides))
        if (o.value === 'noncompliant')
          await actions.create(who.ta, code, {
            title: o.action ?? `${key} 시정`,
            body: o.note,
            itemKeys: [key],
            assigneeId: checker.userId,
            dueOn: isoDay(30),
          })
    }
    const approveAssessment = async (code: string) => {
      await cmpReview.request(who.ta, code, 1, undefined, [
        { order: 1, userId: who.ta2.userId },
        { order: 2, userId: who.commonTa.userId },
      ])
      await cmpReview.decide(who.ta2, code, 1, { decision: 'approve', acknowledgeUnresolved: true })
      await cmpReview.decide(who.commonTa, code, 1, { decision: 'approve', acknowledgeUnresolved: true })
    }
    const platformCode = assessment('금호타이어 MES·POP 이벤트 플랫폼')
    const popCode = assessment('금호타이어 함평 POP')
    const wmsCode = assessment('금호타이어 광주 WMS')
    const tsdbCode = assessment('금호타이어 생산 시계열 적재 DB')
    await selfDone(who.platform, platformCode)
    await judge(platformCode, who.platform, {
      'K-5': {
        value: 'noncompliant',
        note: '운영 클라이언트가 9092 평문 리스너를 쓰고 컨트롤러 리스너는 무인증이다. Connect 설정 토픽에 DB 비밀번호가 평문으로 남는다.',
        action: 'TLS 리스너 전환과 커넥터 비밀번호 환경 변수 참조로 변경',
      },
      'K-7': {
        value: 'exception',
        note: 'DB 백업 주기·세대 관리가 운영 매뉴얼에 미확정이다.',
        reason: '운영 이관 협의 중으로 백업 정책을 1분기 안에 확정한다',
      },
    })
    await approveAssessment(platformCode)
    await selfDone(who.pm, popCode)
    await judge(popCode, who.pm, {
      'K-1': {
        value: 'noncompliant',
        note: 'POP 커넥터 8개가 pk.mode=none + insert라 무손실·멱등 원칙에 어긋나고, 토픽 이름 규칙이 섞여 있다.',
        action: 'POP 커넥터 upsert 전환과 토픽 이름 이관',
      },
      'K-9': {
        value: 'noncompliant',
        note: '범용 EquipmentMessage(payload JSON)와 계약별 스키마가 공존해 인터페이스 명세가 둘이다.',
        action: '발행 라이브러리 단일화(KafkaProducer 계약 기반)',
      },
    })
    await approveAssessment(popCode)
    await selfDone(who.pm, wmsCode)
    await judge(wmsCode, who.pm, {
      'K-2': {
        value: 'exception',
        note: 'Oracle 11g(지원 종료)를 쓴다.',
        reason: 'WMS 전환 사업 확정 전까지 조회 전용 연계로 한시 유지(ADR 승인)',
      },
    })
    await approveAssessment(wmsCode)
    await selfDone(who.platform, tsdbCode)
    log(
      `컴플라이언스: 회차 1개, 플랫폼 ${platformCode} 부분 준수 · POP ${popCode} 미준수 · WMS ${wmsCode} 예외 · 적재 DB ${tsdbCode} 판정 대기`,
    )

    // 프로젝트
    const gateIds = new Map(gates.map((g) => [g.name, g.id]))
    const division = await db.division.findUniqueOrThrow({ where: { code: 'LOG' } })
    for (const pr of PROJECTS) {
      const project = await db.project.create({
        data: {
          divisionId: division.id,
          code: pr.code,
          name: pr.name,
          description: pr.description,
          phase: pr.phase,
          status: pr.status,
          startsOn: dayFromToday(pr.starts),
          endsOn: pr.ends === null ? null : dayFromToday(pr.ends),
          leadArchitectId: ids[pr.lead],
          pmId: ids[pr.pm],
          createdBy: admin.userId,
        },
      })
      const projectSystems = pr.systems.map(sys)
      await db.projectSystem.createMany({
        data: projectSystems.map((systemId) => ({ projectId: project.id, systemId })),
      })
      await db.projectGatePlan.createMany({
        data: Object.entries(pr.plan).flatMap(([gate, offset]) => {
          const gateId = gateIds.get(gate)
          return gateId ? [{ projectId: project.id, gateId, dueOn: dayFromToday(offset) }] : []
        }),
      })
      await db.artifact.updateMany({
        where: {
          projectId: null,
          OR: [
            { type: 'REV', review: { systemId: { in: projectSystems } } },
            {
              type: 'ADR',
              versions: { some: { adrSystems: { some: { systemId: { in: projectSystems } } } } },
            },
          ],
        },
        data: { projectId: project.id },
      })
    }
    log(`프로젝트 ${PROJECTS.length}개: ${PROJECTS.map((x) => `LOG/${x.code}`).join(' ')}`)
  } finally {
    await app.close()
  }
}

function requireLocal(url: string): void {
  const host = new URL(url).hostname
  if (!LOCAL_HOSTS.has(host)) throw new Error(`로컬 DB가 아니어서 거부합니다(${host})`)
}

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  if (!process.argv.includes('--yes'))
    throw new Error('로컬 DB의 업무 데이터를 모두 지웁니다. 계속하려면 --yes 를 붙이세요')
  const appUrl = process.env['DATABASE_URL']
  if (!appUrl) throw new Error('DATABASE_URL이 필요하다')
  const url = process.env['MIGRATION_DATABASE_URL'] ?? appUrl
  // 초기화는 MIGRATION_DATABASE_URL로, 내용 채우기(seedContent)는 앱 모듈이 DATABASE_URL로 쓰므로 둘 다 로컬이어야 한다
  requireLocal(url)
  requireLocal(appUrl)

  const db = createPrismaClient(url)
  try {
    await reset(db)
  } finally {
    await db.$disconnect()
  }
  run('prisma', 'db', 'seed')
  run('seed:reviews')
  await seedContent()
}

void main().catch((error: unknown) => {
  process.stderr.write(
    `${error instanceof Error ? (process.env['DEBUG'] ? (error.stack ?? error.message) : error.message) : String(error)}\n`,
  )
  process.exitCode = 1
})
