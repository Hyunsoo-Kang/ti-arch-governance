import { createPrismaClient } from '../src/shared/prisma/prisma.service.js'

const USAGE =
  '사용법: pnpm --filter api dev:grant <이메일> [admin | architect <AA|TA|DA> <부문코드> | <sales|delivery|common_dev> <부문코드>]'
const AREAS = new Set(['AA', 'TA', 'DA'])
const DIVISION_ROLES = new Set(['sales', 'delivery', 'common_dev'])

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const args = process.argv.slice(2)
  const [email, role = 'admin'] = args
  const area = role === 'architect' ? args[2] : undefined
  const division = role === 'architect' ? args[3] : DIVISION_ROLES.has(role) ? args[2] : undefined
  if (!email || (role !== 'admin' && role !== 'architect' && !DIVISION_ROLES.has(role)))
    throw new Error(USAGE)
  if (role === 'architect' && (!area || !AREAS.has(area) || !division)) throw new Error(USAGE)
  if (DIVISION_ROLES.has(role) && !division) throw new Error(USAGE)
  const db = createPrismaClient(process.env['DATABASE_URL'] ?? '')
  try {
    const user = await db.user.findUniqueOrThrow({ where: { email } })
    const divisionId = division
      ? (await db.division.findUniqueOrThrow({ where: { code: division } })).id
      : null
    const architectArea = role === 'architect' ? (area as 'AA' | 'TA' | 'DA') : null
    const active = await db.roleAssignment.findFirst({
      where: { userId: user.id, role: role as 'admin', architectArea, divisionId, revokedAt: null },
    })
    if (!active)
      await db.roleAssignment.create({
        data: { userId: user.id, role: role as 'admin', architectArea, divisionId, grantedBy: user.id },
      })
  } finally {
    await db.$disconnect()
  }
}

void main()
