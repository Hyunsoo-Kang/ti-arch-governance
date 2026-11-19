import { expect, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, lastMailCode, signup, uniqueEmail } from './support'

test.describe('가입·로그인 (US1)', () => {
  test('회사 도메인이 아닌 이메일은 안내하고 코드를 보내지 않는다', async ({ page }) => {
    await page.goto('/signup')
    await expectNoA11yViolations(page)
    await page.getByLabel('회사 이메일').fill('kim@gmail.com')
    await page.getByLabel('이름').fill('김외부')
    await page.getByRole('combobox', { name: '소속 사업부문' }).click()
    await page.getByRole('option', { name: /항공/ }).click()
    await page.getByLabel('부서').fill('외부')
    await page.getByLabel('직무').fill('영업')
    await page.getByRole('button', { name: '인증 코드 받기' }).click()
    await expect(page.getByRole('main').getByRole('alert')).toHaveText('회사 이메일로만 가입할 수 있습니다')
    await expect(page.getByLabel('인증 코드 6자리')).toHaveCount(0)
  })

  test('가입하면 역할 미지정 상태로 대시보드에 들어간다', async ({ page }) => {
    const email = uniqueEmail('e2e-signup')
    await signup(page, email)
    await expect(page.getByText('금융 · 금융수행팀 · 수행 PM')).toBeVisible()
    await expect(page.getByRole('status')).toContainText('아직 역할이 정해지지 않았습니다')
    await expectNoA11yViolations(page)
  })

  test('틀린 코드는 거부하고 맞는 코드로 로그인한다', async ({ page }) => {
    const email = uniqueEmail('e2e-login')
    createUser(email, '김수행')
    await page.goto('/login')
    await expectNoA11yViolations(page)
    await page.getByLabel('회사 이메일').fill(email)
    await page.getByRole('button', { name: '인증 코드 받기' }).click()
    await page.getByLabel('인증 코드 6자리').waitFor()
    const code = lastMailCode(email)
    await page.getByLabel('인증 코드 6자리').fill(code === '000000' ? '111111' : '000000')
    await page.getByRole('button', { name: '확인' }).click()
    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      '인증 코드가 올바르지 않거나 만료되었습니다',
    )
    await expectNoA11yViolations(page)

    await page.getByLabel('인증 코드 6자리').fill(code)
    await page.getByRole('button', { name: '확인' }).click()
    await expect(page.getByRole('heading', { name: '김수행님, 환영합니다' })).toBeVisible()
  })

  test('로그인하지 않으면 원래 주소를 기억해 로그인 화면으로 보낸다', async ({ page }) => {
    await page.goto('/admin/users?tab=1')
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Fusers%3Ftab%3D1$/)
  })

  test('로그아웃하면 다시 들어갈 수 없다', async ({ page }) => {
    await signup(page, uniqueEmail('e2e-logout'))
    await page.getByRole('button', { name: '로그아웃' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await page.goto('/')
    await expect(page).toHaveURL(/\/login/)
  })
})
