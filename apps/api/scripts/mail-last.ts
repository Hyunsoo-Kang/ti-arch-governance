import { createPrismaClient } from '../src/shared/prisma/prisma.service.js'

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const to = process.argv[2]
  if (!to) throw new Error('사용법: pnpm --filter api mail:last <이메일>')
  const db = createPrismaClient(process.env['DATABASE_URL'] ?? '')
  try {
    const mail = await db.capturedMail.findFirst({ where: { to }, orderBy: { createdAt: 'desc' } })
    console.log(mail ? `${mail.subject}\n\n${mail.text}` : '받은 메일이 없습니다')
  } finally {
    await db.$disconnect()
  }
}

void main()
