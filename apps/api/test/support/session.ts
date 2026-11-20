import { randomUUID } from 'node:crypto'
import type { ArchitectArea, DivisionCode, Role } from '../../src/shared/authz/index.js'
import { generateToken, hashToken } from '../../src/modules/auth/application/secure-token.js'
import { newSessionTimes, sessionPolicy } from '../../src/modules/auth/domain/session.js'
import { PiiCipher } from '../../src/shared/crypto/pii-cipher.js'
import { TEST_PII_KEY } from './app.js'
import { divisionId, ownerDb } from './db.js'

export interface TestGrant {
  role: Role
  division?: DivisionCode
  area?: ArchitectArea
}

export interface TestUser {
  id: string
  email: string
  cookie: string
}

export async function createUser(
  options: {
    grants?: TestGrant[]
    email?: string
    name?: string
    team?: string
    phone?: string
    withSession?: boolean
  } = {},
): Promise<TestUser> {
  const db = ownerDb()
  const email = options.email ?? `u-${randomUUID().slice(0, 8)}@example.com`
  const user = await db.user.create({
    data: {
      email,
      name: options.name ?? '테스트',
      jobTitle: '아키텍트',
      phoneCipher: new PiiCipher(TEST_PII_KEY).encrypt(options.phone ?? '+821000000000'),
      phoneLast4: (options.phone ?? '+821000000000').slice(-4),
      teamId: (await db.team.findUniqueOrThrow({ where: { code: options.team ?? 'DTI' } })).id,
    },
  })
  for (const grant of options.grants ?? []) {
    await db.roleAssignment.create({
      data: {
        userId: user.id,
        role: grant.role,
        architectArea: grant.area ?? null,
        divisionId: grant.division ? await divisionId(grant.division) : null,
        grantedBy: user.id,
      },
    })
  }
  if (options.withSession === false) return { id: user.id, email, cookie: '' }
  const token = generateToken()
  await db.session.create({
    data: {
      userId: user.id,
      tokenHash: new Uint8Array(hashToken(token)),
      ...newSessionTimes(sessionPolicy(2, 12), new Date()),
    },
  })
  return { id: user.id, email, cookie: `tig_session=${token}` }
}
