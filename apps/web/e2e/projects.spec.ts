import { expect, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantArchitect, login, uniqueEmail } from './support'

test.describe('프로젝트 (007 FR-030~FR-031)', () => {
  test.describe.configure({ timeout: 120_000 })

  test('아키텍트가 프로젝트를 등록하고, ADR을 그 프로젝트로 만들어 목록·상세에서 모아 본다', async ({
    browser,
  }) => {
    const email = uniqueEmail('e2e-prj')
    const phone = createUser(email, '프로젝트아키')
    grantArchitect(email, 'TA', 'FIN')
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)
    const code = `E2E${Date.now().toString(36).toUpperCase().slice(-6)}`

    await page.goto('/projects')
    await expect(page.getByRole('heading', { name: '프로젝트' }).first()).toBeVisible()
    await page.getByRole('button', { name: '새 프로젝트' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('combobox', { name: /^부문/ }).click()
    await page.getByRole('option', { name: '금융' }).click()
    // 목록이 닫히며 흐려지는 동안 axe가 옅은 글자를 대비 위반으로 잡지 않게, 닫힐 때까지 기다린다
    await expect(page.getByRole('listbox')).toBeHidden()
    await dialog.getByLabel('코드').fill(code)
    await dialog.getByLabel('이름').fill(`E2E 프로젝트 ${code}`)
    await expectNoA11yViolations(page)
    await dialog.getByRole('button', { name: '만들기' }).click()
    await page.waitForURL(/\/projects\/[0-9a-f-]{36}$/)
    await expect(page.getByRole('heading', { name: `E2E 프로젝트 ${code}` })).toBeVisible()
    await expectNoA11yViolations(page)

    await page.goto('/adrs/new')
    await page.getByLabel('ADR 제목').fill(`프로젝트 결정 ${code}`)
    await page.getByRole('combobox', { name: /^프로젝트/ }).click()
    await page.getByRole('option', { name: new RegExp(`E2E 프로젝트 ${code}`) }).click()
    await page.getByRole('button', { name: '초안 만들기' }).click()
    await page.waitForURL(/\/adrs\/ADR-\d+\/edit/)

    await page.goto(`/adrs?project=FIN/${code}`)
    await expect(page.getByRole('link', { name: `프로젝트 결정 ${code}` })).toBeVisible()
    // E2E 프로젝트가 쌓여 첫 쪽에 없을 수 있어 코드로 찾는다
    await page.goto(`/projects?q=${code}`)
    await page.getByRole('link', { name: `E2E 프로젝트 ${code}` }).click()
    await expect(page.getByRole('link', { name: `프로젝트 결정 ${code}` })).toBeVisible()
  })
})
