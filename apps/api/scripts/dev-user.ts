import { PiiCipher } from '../src/shared/crypto/pii-cipher.js'
import { normalizeKoreanMobile } from '../src/modules/auth/domain/phone.js'
import { createPrismaClient } from '../src/shared/prisma/prisma.service.js'

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const [email, name = '테스트 사용자', teamCode = 'DTI', rawPhone = '010-0000-0000'] = process.argv.slice(2)
  if (!email) throw new Error('사용법: pnpm --filter api dev:user <이메일> [이름] [팀코드] [휴대폰]')
  const phone = normalizeKoreanMobile(rawPhone)
  if (!phone) throw new Error('휴대폰 번호 형식이 아니다')
  const cipher = new PiiCipher(process.env['PII_ENCRYPTION_KEY'] ?? '')
  const db = createPrismaClient(process.env['DATABASE_URL'] ?? '')
  try {
    const team = await db.team.findUniqueOrThrow({ where: { code: teamCode } })
    await db.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        name,
        jobTitle: '테스트',
        teamId: team.id,
        phoneCipher: cipher.encrypt(phone),
        phoneLast4: phone.slice(-4),
      },
    })
  } finally {
    await db.$disconnect()
  }
}

void main()
