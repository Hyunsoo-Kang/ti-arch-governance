import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

function mailDriver(): string | null {
  try {
    const env = readFileSync(new URL('../../api/.env.local', import.meta.url), 'utf8')
    return /^MAIL_DRIVER=(.+)$/m.exec(env)?.[1]?.trim() ?? null
  } catch {
    return null
  }
}

export default function globalSetup(): void {
  const driver = mailDriver()
  if (driver && driver !== 'capture') {
    throw new Error(
      `E2E는 MAIL_DRIVER=capture에서만 실행한다(현재 ${driver}). 테스트 주소로 실제 메일이 나가는 것을 막기 위함이다.`,
    )
  }
  execFileSync('pnpm', ['--filter', 'api', '--silent', 'dev:reset-codes', 'e2e-'], { stdio: 'inherit' })
}
