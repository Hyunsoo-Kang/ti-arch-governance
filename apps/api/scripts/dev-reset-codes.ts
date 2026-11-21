import { createPrismaClient } from '../src/shared/prisma/prisma.service.js'

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const prefix = process.argv[2] ?? 'e2e-'
  const consumedOnly = process.argv.includes('--consumed')
  const db = createPrismaClient(process.env['DATABASE_URL'] ?? '')
  try {
    const { count } = await db.verificationCode.deleteMany({
      where: { email: { startsWith: prefix }, ...(consumedOnly ? { consumedAt: { not: null } } : {}) },
    })
    if (!consumedOnly) console.log(`${prefix}* 인증 코드 ${count}건 삭제`)
  } finally {
    await db.$disconnect()
  }
}

void main()
