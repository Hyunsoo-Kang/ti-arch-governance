import { normalizeKoreanMobile } from '../src/modules/auth/domain/phone.js'
import { createPrismaClient } from '../src/shared/prisma/prisma.service.js'

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const raw = process.argv[2]
  const to = raw ? normalizeKoreanMobile(raw) : null
  if (!to) throw new Error('사용법: pnpm --filter api sms:last <휴대폰>')
  const db = createPrismaClient(process.env['DATABASE_URL'] ?? '')
  try {
    const sms = await db.capturedMail.findFirst({
      where: { channel: 'sms', to },
      orderBy: { createdAt: 'desc' },
    })
    console.log(sms ? sms.text : '받은 문자가 없습니다')
  } finally {
    await db.$disconnect()
  }
}

void main()
