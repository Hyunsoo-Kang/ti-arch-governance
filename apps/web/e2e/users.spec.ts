import { expect, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantAdmin, login, uniqueEmail } from './support'

test.describe('사용자 관리 (US2)', () => {
  test('관리자가 역할 미지정 사용자에게 역할을 주면 그 사용자의 화면이 바뀐다', async ({ browser }) => {
    const adminEmail = uniqueEmail('e2e-admin')
    const adminPhone = await createUser(adminEmail, '관리자')
    await grantAdmin(adminEmail)
    const memberEmail = uniqueEmail('e2e-member')
    const memberPhone = await createUser(memberEmail, '박신입')

    const member = await (await browser.newContext()).newPage()
    await login(member, memberEmail, memberPhone)
    await expect(member.getByRole('status').getByText('역할 미지정')).toBeVisible()
    await expect(member.getByRole('link', { name: '사용자 관리' })).toHaveCount(0)

    const admin = await (await browser.newContext()).newPage()
    await login(admin, adminEmail, adminPhone)
    await admin.getByRole('link', { name: '사용자 관리' }).click()
    await expect(admin.getByRole('heading', { name: '사용자 관리' })).toBeVisible()
    await expectNoA11yViolations(admin)

    await admin.getByRole('combobox', { name: /^상태/ }).click()
    await admin.getByRole('option', { name: '역할 미지정' }).click()
    await expect(admin).toHaveURL(/filter=unassigned/)
    await admin.getByLabel('이름·이메일 검색').fill(memberEmail)
    await admin.getByLabel('이름·이메일 검색').press('Enter')
    await expect(admin.getByRole('link', { name: '박신입' })).toHaveCount(1)
    await admin.getByRole('link', { name: '박신입' }).click()
    await expect(admin.getByText('부여된 역할이 없습니다')).toBeVisible()
    await expectNoA11yViolations(admin)

    // 공통개발은 ADR 제안만 하고 기준선은 만들지 않는다(003 US1-8)
    await expect(admin.getByRole('radio', { name: /^공통개발/ })).toContainText('ADR 제안')
    await admin.getByRole('radio', { name: /^영업/ }).click()
    await admin.getByRole('radio', { name: '금융', exact: true }).click()
    await admin.getByRole('button', { name: '부여', exact: true }).click()
    await expect(admin.getByRole('button', { name: '영업 · 금융 회수' })).toBeVisible()

    await member.getByRole('button', { name: '사용자 메뉴' }).click()
    await member.getByRole('radio', { name: '다크' }).click()
    await member.reload()
    await expect(member.locator('html')).toHaveAttribute('data-theme', 'dark')
    await member.getByRole('button', { name: '사용자 메뉴' }).click()
    await expect(member.getByRole('menu').getByText('영업 · 금융')).toBeVisible()
    await member.keyboard.press('Escape')
    await expect(member.getByRole('status').getByText('역할 미지정')).toHaveCount(0)

    await admin.getByRole('button', { name: '영업 · 금융 회수' }).click()
    await admin.getByRole('button', { name: '회수', exact: true }).click()
    await expect(admin.getByText('부여된 역할이 없습니다')).toBeVisible()
  })

  test('관리자가 아니면 사용자 관리 화면을 볼 수 없다', async ({ page }) => {
    const email = uniqueEmail('e2e-nonadmin')
    await login(page, email, await createUser(email, '최일반'))
    await page.goto('/admin/users')
    await expect(page.getByRole('main').getByRole('alert')).toContainText('플랫폼 관리자만')
  })
})
