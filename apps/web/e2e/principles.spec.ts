import { expect, type Page, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantArchitect, login, uniqueEmail } from './support'

function makeArchitect(name: string): { email: string; phone: string } {
  const email = uniqueEmail('e2e-prn')
  const phone = createUser(email, name)
  grantArchitect(email, 'TA', 'FIN')
  return { email, phone }
}

async function architect(page: Page, name: string): Promise<void> {
  const { email, phone } = makeArchitect(name)
  await login(page, email, phone)
}

async function draftWithContent(page: Page, name: string): Promise<string> {
  await page.goto('/principles/new')
  await page.getByLabel('원칙 이름').fill(name)
  await page.getByRole('button', { name: '초안 만들기' }).click()
  await page.waitForURL(/\/edit$/)
  await page.getByLabel('원칙 서술', { exact: true }).fill('새 시스템은 관리형 서비스를 먼저 검토한다.')
  await page.getByLabel('근거', { exact: true }).fill('운영 부담을 줄인다.')
  await page.getByLabel('시사점', { exact: true }).fill('예외는 ADR로 남긴다.')
  await expect(page.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })
  return /PRN-TA-\d{4}/.exec(page.url())?.[0] ?? ''
}

test.describe('원칙 (002)', () => {
  test('아키텍트가 원칙 초안을 만들고 네 항목을 쓰면 자동 저장된다 (US1)', async ({ page }) => {
    await architect(page, '원칙작성자')
    await page.getByRole('link', { name: '원칙 목록' }).click()
    await page.getByRole('link', { name: '새 원칙' }).click()
    await expect(page.getByRole('radio', { name: 'TA' })).toHaveAttribute('aria-checked', 'true')
    const name = `E2E 원칙 ${Date.now().toString(36)}`
    await page.getByLabel('원칙 이름').fill(name)
    await page.getByRole('button', { name: '초안 만들기' }).click()
    await page.waitForURL(/\/principles\/PRN-TA-\d{4}\/edit$/)

    await page.getByLabel('원칙 서술', { exact: true }).fill('새 시스템은 **관리형 서비스**를 먼저 검토한다.')
    await page.getByLabel('근거', { exact: true }).fill('운영 부담을 줄인다.')
    await page.getByLabel('시사점', { exact: true }).fill('- 예외는 ADR로 남긴다')
    await expect(page.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })
    await page.getByRole('tab', { name: '미리보기' }).first().click()
    await expect(page.locator('strong', { hasText: '관리형 서비스' })).toBeVisible()
    await expectNoA11yViolations(page)

    await page.reload()
    await expect(page.getByLabel('근거', { exact: true })).toHaveValue('운영 부담을 줄인다.')
    await page.getByRole('link', { name: '상세 보기' }).click()
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
    await expect(page.getByText('운영 부담을 줄인다.')).toBeVisible()
  })

  test('두 탭에서 같은 초안을 고치면 나중 탭에 충돌 대화상자가 뜬다 (US1-3)', async ({ page, context }) => {
    await architect(page, '충돌작성자')
    await page.goto('/principles/new')
    await page.getByLabel('원칙 이름').fill(`충돌 ${Date.now().toString(36)}`)
    await page.getByRole('button', { name: '초안 만들기' }).click()
    await page.waitForURL(/\/edit$/)
    const other = await context.newPage()
    await other.goto(page.url())

    await page.getByLabel('근거', { exact: true }).fill('첫 탭의 근거')
    await expect(page.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })
    await other.getByLabel('근거', { exact: true }).fill('둘째 탭의 근거')
    const dialog = other.getByRole('dialog', { name: '다른 변경이 먼저 저장됐어요' })
    await expect(dialog).toBeVisible({ timeout: 10_000 })
    await expectNoA11yViolations(other)
    await dialog.getByRole('button', { name: '내 변경으로 덮어쓰기' }).click()
    await expect(other.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })
    await page.reload()
    await expect(page.getByLabel('근거', { exact: true })).toHaveValue('둘째 탭의 근거')
  })

  test('검토자를 지정해 요청하고 검토자가 댓글을 남긴 뒤 승인하면 승인된다 (US2)', async ({ page, browser }) => {
    const reviewerName = `검토자${Date.now().toString(36).slice(-4)}`
    const reviewer = makeArchitect(reviewerName)
    await architect(page, '요청작성자')
    const code = await draftWithContent(page, `검토 ${Date.now().toString(36)}`)

    await page.getByRole('button', { name: '검토 요청' }).click()
    const dialog = page.getByRole('dialog', { name: '검토 요청' })
    await dialog.getByRole('checkbox', { name: new RegExp(reviewerName) }).check()
    await expectNoA11yViolations(page)
    await dialog.getByRole('button', { name: /1명에게 검토 요청/ }).click()
    await page.waitForURL(new RegExp(`/principles/${code}\\?v=1$`))
    await expect(page.getByText('검토 중').first()).toBeVisible()
    await expect(page.getByText('0/1 승인')).toBeVisible()

    const other = await (await browser.newContext()).newPage()
    await login(other, reviewer.email, reviewer.phone)
    await other.goto(`/principles/${code}`)
    await other.getByLabel('새 댓글').fill('시사점에 예시를 더해 주세요')
    await other.getByRole('button', { name: '남기기' }).click()
    await expect(other.getByText('해결 안 됨 1개')).toBeVisible()
    await other.getByRole('button', { name: '승인', exact: true }).click()
    await expect(other.getByText(/해결되지 않은 댓글이 1개/)).toBeVisible()
    await expectNoA11yViolations(other)
    await other.getByRole('button', { name: '그래도 승인' }).click()
    await expect(other.getByText('1/1 승인')).toHaveCount(0)
    await expect(other.getByText('승인', { exact: true }).first()).toBeVisible()

    await page.reload()
    await expect(page.getByText('승인됨').first()).toBeVisible()
    await expect(page.getByRole('button', { name: '검토 요청' })).toHaveCount(0)
  })
})
