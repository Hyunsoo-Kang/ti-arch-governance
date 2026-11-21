import { expect, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantAdmin, login, uniqueEmail } from './support'

test('관리자가 기술 카테고리를 추가하고 사용 중지한다 (US6)', async ({ page }) => {
  const email = uniqueEmail('e2e-taxonomy')
  const phone = createUser(email, '분류관리자')
  grantAdmin(email)
  await login(page, email, phone)

  await page.getByRole('link', { name: '분류 관리' }).click()
  await expect(page.getByRole('heading', { name: '분류 관리' })).toBeVisible()
  const code = `e2e-${Date.now().toString(36)}`
  await page.getByLabel(/코드/).fill(code)
  const label = `E2E ${code}`
  await page.getByLabel('이름', { exact: true }).fill(label)
  await page.getByRole('button', { name: '추가' }).click()
  const toggle = page.getByRole('switch', { name: `${label} 사용` })
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await expectNoA11yViolations(page)
})
