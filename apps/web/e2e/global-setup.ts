import { execFileSync } from 'node:child_process'

export default function globalSetup(): void {
  execFileSync('pnpm', ['--filter', 'api', '--silent', 'dev:reset-codes', 'e2e-'], {
    stdio: ['ignore', 'inherit', 'pipe'],
  })
}
