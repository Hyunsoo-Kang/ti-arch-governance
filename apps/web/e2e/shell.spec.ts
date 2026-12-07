import { expect, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantAdmin, login, signup, uniqueEmail } from './support'

test.describe('앱 셸 (US5)', () => {
  test('⌘K를 키보드만으로 열고 찾아 이동한다', async ({ page }) => {
    const email = uniqueEmail('e2e-shell-admin')
    const phone = await createUser(email, '셸관리자')
    await grantAdmin(email)
    await login(page, email, phone)

    await page.keyboard.press('ControlOrMeta+k')
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('combobox')).toBeFocused()
    await page.keyboard.type('감사')
    await expect(dialog.getByRole('option', { name: /감사 이력/ })).toHaveAttribute('aria-selected', 'true')
    await expectNoA11yViolations(page)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/admin\/audit/)
    await expect(page.getByRole('heading', { name: '감사 이력' })).toBeVisible()
  })

  test('가입 알림을 열어 해당 사용자로 이동하고 읽음 처리된다', async ({ page, browser }) => {
    const email = uniqueEmail('e2e-bell-admin')
    const phone = await createUser(email, '알림관리자')
    await grantAdmin(email)

    const newcomer = await browser.newPage()
    const newcomerEmail = uniqueEmail('e2e-bell-new')
    await signup(newcomer, newcomerEmail, '신입알림')
    await newcomer.close()

    await login(page, email, phone)
    const bell = page.getByRole('button', { name: /알림 \d+개 읽지 않음/ })
    await expect(bell).toBeVisible()
    await bell.click()
    await page
      .getByRole('button', { name: /신입알림님이 역할 부여를 기다리고 있습니다/ })
      .first()
      .click()
    await expect(page).toHaveURL(/\/admin\/users\/[0-9a-f-]+$/)
    await expect(page.getByRole('heading', { name: '신입알림' })).toBeVisible()
    await expect(page.getByRole('main').getByText('역할 부여 요청').first()).toHaveCount(0)
  })

  test('다크 테마와 사이드바 접힘이 다시 열어도 유지되고 첫 화면부터 적용된다', async ({ page }) => {
    const email = uniqueEmail('e2e-theme')
    await login(page, email, await createUser(email, '테마사용자'))

    await page.getByRole('button', { name: /사용자 메뉴/ }).click()
    await page.getByRole('radio', { name: '다크' }).click()
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: '메뉴 접기' }).click()

    const html = await (await page.request.get('/')).text()
    expect(html).toMatch(/<html[^>]*data-theme="dark"/)
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.getByRole('button', { name: '메뉴 펼치기' })).toBeVisible()
    await expect(page.getByRole('link', { name: '사용자 관리' })).toHaveCount(0)
    await expectNoA11yViolations(page)
  })
})
