import type { ArchitectArea, DivisionCode } from '../src/shared/authz/index.js'
import { PiiCipher } from '../src/shared/crypto/pii-cipher.js'
import type { Db } from '../src/shared/prisma/transaction.js'

export type SeedGrant =
  { role: 'architect'; area?: ArchitectArea | undefined } | { role: 'delivery' | 'sales' }

/** 시험 사용자(seed-{key}@example.com)를 만들거나 읽고 그 부문 역할을 준다. 시드 스크립트끼리 같은 사람을 공유한다 */
export async function ensureSeedUser(
  db: Db,
  key: string,
  name: string,
  grant: SeedGrant,
  division: DivisionCode,
  last4: string,
): Promise<string> {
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
    role: grant.role,
    architectArea: grant.role === 'architect' ? (grant.area ?? null) : null,
    divisionId,
    revokedAt: null,
  }
  if (!(await db.roleAssignment.findFirst({ where })))
    await db.roleAssignment.create({ data: { ...where, revokedAt: undefined, grantedBy: user.id } })
  return user.id
}

export const ms = (started: number): string => `${Date.now() - started}ms`
