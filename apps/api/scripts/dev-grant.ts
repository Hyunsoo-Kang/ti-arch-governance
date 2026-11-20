import { createPrismaClient } from '../src/shared/prisma/prisma.service.js'

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const [email, role = 'admin'] = process.argv.slice(2)
  if (!email || role !== 'admin') throw new Error('사용법: pnpm --filter api dev:grant <이메일> [admin]')
  const db = createPrismaClient(process.env['DATABASE_URL'] ?? '')
  try {
    const user = await db.user.findUniqueOrThrow({ where: { email } })
    const active = await db.roleAssignment.findFirst({ where: { userId: user.id, role, revokedAt: null } })
    if (!active) await db.roleAssignment.create({ data: { userId: user.id, role, grantedBy: user.id } })
  } finally {
    await db.$disconnect()
  }
}

void main()
