import { expect, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantAdmin, login, uniqueEmail } from './support'

test('관리자가 기술 카테고리를 추가·사용 중지·삭제한다 (US6)', async ({ page }) => {
  const email = uniqueEmail('e2e-taxonomy')
  const phone = createUser(email, '분류관리자')
  grantAdmin(email)
  await login(page, email, phone)

  await page.getByRole('link', { name: '분류 관리' }).click()
  await expect(page.getByRole('heading', { name: '분류 관리' })).toBeVisible()
  const code = `e2e-${Date.now().toString(36)}`
  const label = `E2E ${code}`
  await page.getByRole('button', { name: '카테고리 추가' }).click()
  const panel = page.getByRole('dialog', { name: '새 기술 카테고리' })
  await panel.getByLabel('이름', { exact: true }).fill(label)
  await panel.getByLabel(/코드/).fill(code)
  await panel.getByRole('button', { name: '카테고리 추가' }).click()
  const toggle = page.getByRole('switch', { name: `${label} 사용` })
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')

  await page.getByRole('button', { name: `${label} 더보기` }).click()
  await page.getByRole('menuitem', { name: /삭제/ }).click()
  const hold = page.getByRole('button', { name: `${label} 길게 눌러 삭제` })
  await hold.hover()
  await page.mouse.down()
  await page.waitForTimeout(400)
  await page.mouse.up()
  await expect(hold).toBeVisible()
  await hold.hover()
  await page.mouse.down()
  await page.waitForTimeout(1500)
  await page.mouse.up()
  await expect(toggle).toHaveCount(0)
  await expectNoA11yViolations(page)
})
