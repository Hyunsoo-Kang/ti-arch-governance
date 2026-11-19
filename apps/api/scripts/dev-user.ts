import { createPrismaClient } from '../src/shared/prisma/prisma.service'

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const [email, name = '테스트 사용자', teamCode = 'DTI'] = process.argv.slice(2)
  if (!email) throw new Error('사용법: pnpm --filter api dev:user <이메일> [이름] [팀코드]')
  const db = createPrismaClient(process.env['DATABASE_URL'] ?? '')
  try {
    const team = await db.team.findUniqueOrThrow({ where: { code: teamCode } })
    await db.user.upsert({
      where: { email },
      update: {},
      create: { email, name, jobTitle: '테스트', teamId: team.id },
    })
  } finally {
    await db.$disconnect()
  }
}

void main()
