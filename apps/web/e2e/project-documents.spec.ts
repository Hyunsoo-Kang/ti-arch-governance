import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantArchitect, login, uniqueEmail } from './support'

const PDF = (text: string) => Buffer.from(`%PDF-1.7\n% ${text}\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n`)

test.describe('프로젝트 문서 (052)', () => {
  test.describe.configure({ timeout: 120_000 })

  test('RFP를 올리고 새 판을 올리면 지난 판이 남고, 내려받기·보관을 한다', async ({ browser }) => {
    const email = uniqueEmail('e2e-prj-doc')
    const phone = await createUser(email, '문서아키')
    await grantArchitect(email, 'TA', 'FIN')
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)
    const code = `DOC${randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()}`

    await page.goto('/projects/new')
    const form = page.getByRole('main')
    await form.getByRole('combobox', { name: /^부문/ }).click()
    await page.getByRole('option', { name: '금융' }).click()
    await expect(page.getByRole('listbox')).toBeHidden()
    await form.getByLabel('코드').fill(code)
    await form.getByLabel('이름').fill(`문서 프로젝트 ${code}`)
    await form.getByRole('button', { name: '만들기' }).click()
    await page.waitForURL(/\/projects\/[0-9a-f-]{36}$/)

    const section = page.getByRole('region', { name: '문서' })
    await section
      .locator('input[type=file]')
      .first()
      .setInputFiles({
        name: '프로젝트 제안요청서(RFP)_현대화.pdf',
        mimeType: 'application/pdf',
        buffer: PDF('v1'),
      })
    await expect(section.getByLabel('제목')).toHaveValue('프로젝트 제안요청서(RFP) 현대화')
    await expectNoA11yViolations(page)
    await section.getByRole('button', { name: '올리기' }).click()

    const row = section.getByRole('listitem').filter({ hasText: '프로젝트 제안요청서(RFP) 현대화' })
    await expect(row.getByText('RFP', { exact: true })).toBeVisible({ timeout: 15_000 })
    await expect(row.getByText('1판')).toBeVisible()

    await row
      .locator('input[type=file]')
      .setInputFiles({ name: 'rfp-v2.pdf', mimeType: 'application/pdf', buffer: PDF('v2') })
    await expect(row.getByText('2판')).toBeVisible({ timeout: 15_000 })
    await row.getByRole('button', { name: '지난 판 1개' }).click()
    await expect(row.getByText('프로젝트 제안요청서(RFP)_현대화.pdf')).toBeVisible()
    await expectNoA11yViolations(page)

    const href = await row.getByRole('link', { name: 'rfp-v2.pdf 내려받기' }).getAttribute('href')
    const download = await page.request.get(href ?? '', { maxRedirects: 0 })
    expect(download.status()).toBe(302)

    const hold = row.getByRole('button', { name: '이 판 보관' })
    await hold.hover()
    await page.mouse.down()
    await page.waitForTimeout(1500)
    await page.mouse.up()
    await expect(row.getByText('1판')).toBeVisible({ timeout: 15_000 })
    await expect(row.getByRole('button', { name: /지난 판/ })).toHaveCount(0)
  })
})
