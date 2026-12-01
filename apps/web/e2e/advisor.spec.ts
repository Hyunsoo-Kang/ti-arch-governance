import { expect, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantRole, login, uniqueEmail } from './support'

const SHOT = process.env['E2E_SHOT_DIR']

test.describe('AI 아키텍처 권고 (007, 헌장 IV)', () => {
  test.describe.configure({ timeout: 180_000 })

  test('요구사항 → 범위 확인 → 권고(인용) → 이력', async ({ browser }) => {
    const email = uniqueEmail('e2e-adv')
    const phone = createUser(email, '권고수행')
    grantRole(email, 'delivery', 'FIN')
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)

    await page.goto('/advisor/new')
    await expect(page.getByRole('heading', { name: '새 아키텍처 권고' })).toBeVisible()
    await expectNoA11yViolations(page)
    await page
      .getByLabel('요구사항')
      .fill('정산 배치를 CentOS 서버에서 돌리고 Oracle DB를 쓴다. 담당 010-1234-5678')
    await page.getByRole('button', { name: '권고 받기' }).click()
    await page.waitForURL(/\/advisor\/[0-9a-f-]{36}$/)

    await expect(page.getByRole('heading', { name: '부문·프로젝트를 확인해 주세요' })).toBeVisible({
      timeout: 30_000,
    })
    if (SHOT) await page.screenshot({ path: `${SHOT}/1-scope.png`, fullPage: true })
    await expectNoA11yViolations(page)
    await page.getByRole('button', { name: '이 범위로 조사' }).click()

    await expect(page.getByRole('heading', { name: '기술 권고' })).toBeVisible({ timeout: 60_000 })
    await expect(page.getByText('근거 확인률')).toBeVisible()
    if (SHOT) await page.screenshot({ path: `${SHOT}/2-result.png`, fullPage: true })
    await expectNoA11yViolations(page)
    await page.getByText('보낸 요구사항(개인정보 가림)').click()
    await expect(page.getByText('[가림:전화]')).toBeVisible()
    await page.getByRole('button', { name: '조사 기록 보기' }).click()
    await expect(page.getByText('산출물 검색').first()).toBeVisible()

    await page.goto('/advisor')
    await expect(page.getByRole('link', { name: /정산 배치를 CentOS/ })).toBeVisible()
    if (SHOT) await page.screenshot({ path: `${SHOT}/3-list.png` })
    await expectNoA11yViolations(page)
  })
})
