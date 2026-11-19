import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

export const DOMAIN = process.env['E2E_EMAIL_DOMAIN'] ?? 'example.com'

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}@${DOMAIN}`
}

export function lastMailCode(email: string): string {
  const out = execFileSync('pnpm', ['--filter', 'api', '--silent', 'mail:last', email], { encoding: 'utf8' })
  const code = /인증 코드: (\d{6})/.exec(out)?.[1]
  if (!code) throw new Error(`코드를 찾지 못함: ${out}`)
  return code
}

export function createUser(email: string, name: string): void {
  execFileSync('pnpm', ['--filter', 'api', '--silent', 'dev:user', email, name], { encoding: 'utf8' })
}

export async function expectNoA11yViolations(page: Page): Promise<void> {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
}

export async function pick(page: Page, label: string, option: string): Promise<void> {
  await page.getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: option }).click()
}

export async function signup(page: Page, email: string, name = '김수행'): Promise<void> {
  await page.goto('/signup')
  await page.getByLabel('회사 이메일').fill(email)
  await page.getByLabel('이름').fill(name)
  await pick(page, '소속 담당', '금융담당')
  await pick(page, '소속 팀', '금융DX1팀')
  await page.getByLabel('직무 (선택)').fill('수행 PM')
  await page.getByRole('button', { name: '인증 코드 받기' }).click()
  const codeInput = page.getByLabel('인증 코드 6자리')
  await codeInput.waitFor()
  await codeInput.fill(lastMailCode(email))
  await page.getByRole('button', { name: '확인' }).click()
  await expect(page.getByRole('heading', { name: `${name}님, 환영합니다` })).toBeVisible()
}
