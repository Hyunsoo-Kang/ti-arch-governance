import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { IssueEmergencyCodeHandler } from '../src/modules/auth/application/issue-emergency-code.handler.js'

async function main(): Promise<void> {
  const email = process.argv[2]
  if (!email) throw new Error('사용법: pnpm --filter api auth:issue-code <이메일>')
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] })
  try {
    const issued = await app
      .get(IssueEmergencyCodeHandler, { strict: false })
      .execute({ email, issuedBy: null })
    const until = issued.expiresAt.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })
    process.stdout.write(`코드 ${issued.code} (${issued.purpose}, ${until}까지)\n본인 확인 후 전달하세요.\n`)
  } finally {
    await app.close()
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
