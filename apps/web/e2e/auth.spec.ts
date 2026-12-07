import { expect, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, lastSmsCode, login, pick, signup, uniqueEmail } from './support'

test.describe('가입·로그인 (US1)', () => {
  test('회사 도메인이 아닌 이메일은 안내하고 코드를 보내지 않는다', async ({ page }) => {
    await page.goto('/signup')
    await expectNoA11yViolations(page)
    await expect(page.getByRole('button', { name: '인증 요청' })).toBeHidden()
    await page.getByLabel('회사 이메일').fill('kim@gmail.com')
    await page.getByRole('button', { name: '인증 요청' }).click()
    await expect(page.getByRole('main').getByRole('alert')).toHaveText('회사 이메일로만 가입할 수 있습니다')
    await expect(page.getByLabel('이메일 인증 코드')).toHaveCount(0)
  })

  test('휴대폰 번호가 올바른 형식일 때만 발송 버튼이 나타난다', async ({ page }) => {
    await page.goto('/signup')
    const send = page.getByRole('button', { name: '인증번호 발송' })
    await page.getByLabel('휴대폰 번호').fill('010-12')
    await expect(send).toBeHidden()
    await page.getByLabel('휴대폰 번호').fill('010-1234-5678')
    await expect(send).toBeVisible()
  })

  test('가입하면 역할 미지정 상태로 대시보드에 들어간다', async ({ page }) => {
    const email = uniqueEmail('e2e-signup')
    await signup(page, email)
    await expect(page.getByText('금융담당 · 금융DX1팀 · 수행 PM')).toBeVisible()
    await expect(page.getByRole('main').getByRole('status')).toContainText('아직 역할이 정해지지 않았습니다')
    await expectNoA11yViolations(page)
  })

  test('틀린 코드는 거부하고 맞는 코드로 로그인한다', async ({ page }) => {
    const email = uniqueEmail('e2e-login')
    const phone = await createUser(email, '김수행')
    await page.goto('/login')
    await expectNoA11yViolations(page)
    await page.getByLabel('회사 이메일').fill(email)
    await page.getByRole('button', { name: '인증 코드 받기' }).click()
    const codeInput = page.getByLabel('문자 인증 코드')
    await codeInput.waitFor()
    await expect(page.getByText(/010-\*\*\*\*-\d{4}로 보낸 6자리/)).toBeVisible()
    const code = await lastSmsCode(phone)
    await codeInput.fill(code === '000000' ? '111111' : '000000')
    await expect(page.getByRole('main').getByRole('alert')).toContainText('인증 코드가 일치하지 않습니다')
    await expectNoA11yViolations(page)
    await codeInput.fill(code)
    await expect(page.getByRole('heading', { name: '김수행님, 환영합니다' })).toBeVisible()
  })

  test('담당을 고르기 전에는 팀을 고를 수 없고, 담당을 바꾸면 팀이 초기화된다', async ({ page }) => {
    await page.goto('/signup')
    const team = page.getByRole('combobox', { name: '소속 팀' })
    await expect(team).toBeDisabled()
    await pick(page, '소속 담당', 'DX컨설팅담당')
    await pick(page, '소속 팀', 'TI팀')
    await expect(team).toContainText('TI팀')
    await pick(page, '소속 담당', '금융담당')
    await expect(team).toContainText('선택해 주세요')
    await team.click()
    await expect(page.getByRole('option')).toHaveText(['SFS금융DX1팀', 'SFB금융DX2팀', 'SICAX사업팀'])
  })

  test('드롭다운 항목은 사람처럼 눌러도 한 번에 선택된다', async ({ page }) => {
    await page.goto('/signup')
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(1200)
    const pressLikeHuman = async (target: ReturnType<typeof page.getByRole>) => {
      await target.scrollIntoViewIfNeeded()
      const box = await target.boundingBox()
      if (!box) throw new Error('대상이 보이지 않음')
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      await page.waitForTimeout(150)
      await page.mouse.up()
    }
    const orgUnit = page.getByRole('combobox', { name: '소속 담당' })
    await pressLikeHuman(orgUnit)
    await page.waitForTimeout(500)
    await pressLikeHuman(page.getByRole('option', { name: '금융담당' }))
    await expect(orgUnit).toContainText('금융담당')
    await expect(orgUnit).toHaveAttribute('aria-expanded', 'false')
    const team = page.getByRole('combobox', { name: '소속 팀' })
    await pressLikeHuman(team)
    await page.waitForTimeout(500)
    await pressLikeHuman(page.getByRole('option', { name: '금융DX2팀' }))
    await expect(team).toContainText('금융DX2팀')
  })

  test('로그인하지 않으면 원래 주소를 기억해 로그인 화면으로 보낸다', async ({ page }) => {
    await page.goto('/admin/users?tab=1')
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Fusers%3Ftab%3D1$/)
  })

  test('로그아웃하면 다시 들어갈 수 없다', async ({ page }) => {
    // 가입 화면은 위 '가입하면…' 시험이 본다. 여기서는 로그아웃만 보므로 사용자를 만들어 API로 로그인한다
    const email = uniqueEmail('e2e-logout')
    await login(page, email, await createUser(email, '김수행'))
    await page.getByRole('button', { name: '사용자 메뉴' }).click()
    await page.getByRole('menuitem', { name: '로그아웃' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await page.goto('/')
    await expect(page).toHaveURL(/\/login/)
  })
})
