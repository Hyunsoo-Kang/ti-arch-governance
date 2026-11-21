import { createPrismaClient } from '../src/shared/prisma/prisma.service.js'

const USAGE = '사용법: pnpm --filter api dev:grant <이메일> [admin | architect <AA|TA|DA> <부문코드>]'
const AREAS = new Set(['AA', 'TA', 'DA'])

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const [email, role = 'admin', area, division] = process.argv.slice(2)
  if (!email || (role !== 'admin' && role !== 'architect')) throw new Error(USAGE)
  if (role === 'architect' && (!area || !AREAS.has(area) || !division)) throw new Error(USAGE)
  const db = createPrismaClient(process.env['DATABASE_URL'] ?? '')
  try {
    const user = await db.user.findUniqueOrThrow({ where: { email } })
    const divisionId =
      role === 'architect'
        ? (await db.division.findUniqueOrThrow({ where: { code: division ?? '' } })).id
        : null
    const architectArea = role === 'architect' ? (area as 'AA' | 'TA' | 'DA') : null
    const active = await db.roleAssignment.findFirst({
      where: { userId: user.id, role, architectArea, divisionId, revokedAt: null },
    })
    if (!active)
      await db.roleAssignment.create({
        data: { userId: user.id, role, architectArea, divisionId, grantedBy: user.id },
      })
  } finally {
    await db.$disconnect()
  }
}

void main()
