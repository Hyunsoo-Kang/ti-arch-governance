// 개발·E2E 보조 동작. 사람이 쓰는 `pnpm --filter api dev:*`·`*:last` 스크립트와
// E2E 보조 프로세스(e2e-helper.ts)가 같은 함수를 쓴다 — 규칙은 여기 한곳.
import { normalizeKoreanMobile } from '../src/modules/auth/domain/phone.js'
import { PiiCipher } from '../src/shared/crypto/pii-cipher.js'
import { createPrismaClient } from '../src/shared/prisma/prisma.service.js'

export type Db = ReturnType<typeof createPrismaClient>

export function assertNotProduction(): void {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
}

export function openDb(): Db {
  return createPrismaClient(process.env['DATABASE_URL'] ?? '')
}

/** 한 번 열고 닫는 CLI용 */
export async function withDb(work: (db: Db) => Promise<void>): Promise<void> {
  assertNotProduction()
  const db = openDb()
  try {
    await work(db)
  } finally {
    await db.$disconnect()
  }
}

export async function upsertUser(
  db: Db,
  email: string,
  name = '테스트 사용자',
  teamCode = 'DTI',
  rawPhone = '010-0000-0000',
): Promise<void> {
  const phone = normalizeKoreanMobile(rawPhone)
  if (!phone) throw new Error('휴대폰 번호 형식이 아니다')
  const cipher = new PiiCipher(process.env['PII_ENCRYPTION_KEY'] ?? '')
  const team = await db.team.findUniqueOrThrow({ where: { code: teamCode } })
  await db.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name,
      jobTitle: '테스트',
      teamId: team.id,
      phoneCipher: cipher.encrypt(phone),
      phoneLast4: phone.slice(-4),
    },
  })
}

export const GRANT_USAGE =
  '사용법: pnpm --filter api dev:grant <이메일> [admin | architect <AA|TA|DA> <부문코드> | <sales|delivery|common_dev> <부문코드>]'
const AREAS = new Set(['AA', 'TA', 'DA'])
const DIVISION_ROLES = new Set(['sales', 'delivery', 'common_dev'])

/** dev:grant 인자 그대로: <이메일> [admin | architect <영역> <부문> | <부문 역할> <부문>] */
export async function grant(db: Db, args: string[]): Promise<void> {
  const [email, role = 'admin'] = args
  const area = role === 'architect' ? args[2] : undefined
  const division = role === 'architect' ? args[3] : DIVISION_ROLES.has(role) ? args[2] : undefined
  if (!email || (role !== 'admin' && role !== 'architect' && !DIVISION_ROLES.has(role)))
    throw new Error(GRANT_USAGE)
  if (role === 'architect' && (!area || !AREAS.has(area) || !division)) throw new Error(GRANT_USAGE)
  if (DIVISION_ROLES.has(role) && !division) throw new Error(GRANT_USAGE)
  const user = await db.user.findUniqueOrThrow({ where: { email } })
  const divisionId = division ? (await db.division.findUniqueOrThrow({ where: { code: division } })).id : null
  const architectArea = role === 'architect' ? (area as 'AA' | 'TA' | 'DA') : null
  const active = await db.roleAssignment.findFirst({
    where: { userId: user.id, role: role as 'admin', architectArea, divisionId, revokedAt: null },
  })
  if (!active)
    await db.roleAssignment.create({
      data: { userId: user.id, role: role as 'admin', architectArea, divisionId, grantedBy: user.id },
    })
}

/** 접두사로 시작하는 이메일의 인증 코드를 지운다(consumedOnly면 사용된 것만). 지운 건수 */
export async function resetCodes(db: Db, prefix: string, consumedOnly: boolean): Promise<number> {
  const { count } = await db.verificationCode.deleteMany({
    where: { email: { startsWith: prefix }, ...(consumedOnly ? { consumedAt: { not: null } } : {}) },
  })
  return count
}

/** 그 주소로 마지막에 잡아 둔 메일(capture 드라이버). 제목과 본문 */
export async function lastMail(db: Db, to: string): Promise<string> {
  const mail = await db.capturedMail.findFirst({ where: { to }, orderBy: { createdAt: 'desc' } })
  return mail ? `${mail.subject}\n\n${mail.text}` : '받은 메일이 없습니다'
}

/** 그 번호로 마지막에 잡아 둔 문자(capture 드라이버) */
export async function lastSms(db: Db, rawPhone: string): Promise<string> {
  const to = normalizeKoreanMobile(rawPhone)
  if (!to) throw new Error('사용법: pnpm --filter api sms:last <휴대폰>')
  const sms = await db.capturedMail.findFirst({
    where: { channel: 'sms', to },
    orderBy: { createdAt: 'desc' },
  })
  return sms ? sms.text : '받은 문자가 없습니다'
}
