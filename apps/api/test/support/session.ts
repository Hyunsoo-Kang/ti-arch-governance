import { randomUUID } from 'node:crypto'
import type { ArchitectArea, DivisionCode, Role } from '../../src/shared/authz/index'
import { generateToken, hashToken } from '../../src/modules/auth/application/secure-token'
import { newSessionTimes } from '../../src/modules/auth/domain/session'
import { divisionId, ownerDb } from './db'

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
    division?: DivisionCode
    withSession?: boolean
  } = {},
): Promise<TestUser> {
  const db = ownerDb()
  const email = options.email ?? `u-${randomUUID().slice(0, 8)}@example.com`
  const user = await db.user.create({
    data: {
      email,
      name: options.name ?? '테스트',
      department: 'TI',
      jobTitle: '아키텍트',
      signupDivisionId: await divisionId(options.division ?? 'FIN'),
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
    data: { userId: user.id, tokenHash: new Uint8Array(hashToken(token)), ...newSessionTimes(new Date()) },
  })
  return { id: user.id, email, cookie: `tig_session=${token}` }
}
