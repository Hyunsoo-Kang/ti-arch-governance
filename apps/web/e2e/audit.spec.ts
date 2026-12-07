import { expect, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantAdmin, login, uniqueEmail } from './support'

test.describe('감사 이력 (US4)', () => {
  test('관리자가 역할을 주면 최근 7일 · 권한 변경 기록에 전·후가 남는다', async ({ page }) => {
    const adminEmail = uniqueEmail('e2e-audit-admin')
    const adminPhone = await createUser(adminEmail, '감사관리자')
    await grantAdmin(adminEmail)
    const memberEmail = uniqueEmail('e2e-audit-member')
    await createUser(memberEmail, '최감사대상')

    await login(page, adminEmail, adminPhone)
    await page.goto(`/admin/users?q=${encodeURIComponent(memberEmail)}`)
    await page.getByRole('link', { name: '최감사대상' }).click()
    await page.getByRole('radio', { name: /^영업/ }).click()
    await page.getByRole('radio', { name: '항공', exact: true }).click()
    await page.getByRole('button', { name: '부여', exact: true }).click()
    await expect(page.getByRole('button', { name: '영업 · 항공 회수' })).toBeVisible()

    await page.getByRole('link', { name: '감사 이력' }).click()
    await expect(page.getByRole('heading', { name: '감사 이력' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: /최근 7일/ })).toBeVisible()
    await page.getByRole('combobox', { name: /^행위 유형/ }).click()
    await page.getByRole('option', { name: '권한 변경' }).click()
    await page.getByLabel('행위자 이름·이메일').fill(adminEmail)
    await page.getByLabel('행위자 이름·이메일').press('Enter')
    await expect(page).toHaveURL(/kind=role/)
    const row = page.getByRole('button', { name: /역할 부여 상세 보기/ }).first()
    await expect(row).toBeVisible()
    await expectNoA11yViolations(page)

    await row.click()
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByRole('heading', { name: '역할 부여' })).toBeVisible()
    await expect(sheet.getByText('"divisionCode":"AIR"')).toBeVisible()
    await expectNoA11yViolations(page)
  })

  test('일반 사용자는 감사 이력을 볼 수 없다', async ({ page }) => {
    const email = uniqueEmail('e2e-audit-user')
    await login(page, email, await createUser(email, '최일반'))
    await expect(page.getByRole('link', { name: '감사 이력' })).toHaveCount(0)
    await page.goto('/admin/audit')
    await expect(page.getByRole('main').getByRole('alert')).toContainText('관리자와 감사자만')
  })
})
