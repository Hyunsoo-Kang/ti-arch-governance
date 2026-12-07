import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantArchitect, login, uniqueEmail } from './support'

// 프로젝트 코드는 부문 안에서 유일하다. 같은 ms에 도는 반복(--repeat-each·병렬 워커)끼리 시각으로 만든 코드가 겹쳐 409가 나지 않게 무작위로 만든다
const uniqueCode = (prefix: string) =>
  `${prefix}${randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()}`

test.describe('프로젝트 (007 FR-030~FR-031)', () => {
  test.describe.configure({ timeout: 120_000 })

  test('아키텍트가 프로젝트를 등록하고, ADR을 그 프로젝트로 만들어 목록·상세에서 모아 본다', async ({
    browser,
  }) => {
    const email = uniqueEmail('e2e-prj')
    const phone = await createUser(email, '프로젝트아키')
    await grantArchitect(email, 'TA', 'FIN')
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)
    const code = uniqueCode('E2E')

    await page.goto('/projects')
    await expect(page.getByRole('heading', { name: '프로젝트' }).first()).toBeVisible()
    await page.getByRole('link', { name: '새 프로젝트' }).click()
    await page.waitForURL(/\/projects\/new$/)
    const form = page.getByRole('main')
    await form.getByRole('combobox', { name: /^부문/ }).click()
    await page.getByRole('option', { name: '금융' }).click()
    // 목록이 닫히며 흐려지는 동안 axe가 옅은 글자를 대비 위반으로 잡지 않게, 닫힐 때까지 기다린다
    await expect(page.getByRole('listbox')).toBeHidden()
    await form.getByLabel('코드').fill(code)
    await form.getByLabel('이름').fill(`E2E 프로젝트 ${code}`)
    await expectNoA11yViolations(page)
    await form.getByRole('button', { name: '만들기' }).click()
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

  test('프로젝트를 종료하면 종료 필터에서 보이고, 다시 진행하면 진행 목록으로 돌아온다(015)', async ({
    browser,
  }) => {
    const email = uniqueEmail('e2e-prj-close')
    const phone = await createUser(email, '종료아키')
    await grantArchitect(email, 'TA', 'FIN')
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)
    const code = uniqueCode('E2C')
    const name = `E2E 종료 ${code}`

    await page.goto('/projects')
    await page.getByRole('link', { name: '새 프로젝트' }).click()
    await page.waitForURL(/\/projects\/new$/)
    const form = page.getByRole('main')
    await form.getByRole('combobox', { name: /^부문/ }).click()
    await page.getByRole('option', { name: '금융' }).click()
    await expect(page.getByRole('listbox')).toBeHidden()
    await form.getByLabel('코드').fill(code)
    await form.getByLabel('이름').fill(name)
    await form.getByRole('button', { name: '만들기' }).click()
    await page.waitForURL(/\/projects\/[0-9a-f-]{36}$/)
    const detailUrl = page.url()

    await page.getByRole('button', { name: '프로젝트 종료' }).click()
    const confirm = page.getByRole('dialog', { name: '프로젝트를 종료할까요?' })
    await expect(confirm.getByText(/프로젝트 고르기 목록에서 빠져/)).toBeVisible()
    await expectNoA11yViolations(page)
    await confirm.getByRole('button', { name: '종료', exact: true }).click()
    await expect(confirm).toBeHidden()
    await expect(page.getByRole('button', { name: '다시 진행' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '바로 하기' })).toBeHidden()

    await page.goto(`/projects?q=${code}`)
    await expect(page.getByText('조건에 맞는 프로젝트가 없습니다.')).toBeVisible()
    await page.getByRole('combobox', { name: /^상태/ }).click()
    await page.getByRole('option', { name: '종료' }).click()
    await expect(page.getByRole('link', { name })).toBeVisible()

    await page.goto(detailUrl)
    await page.getByRole('button', { name: '다시 진행' }).click()
    const reopen = page.getByRole('dialog', { name: '프로젝트를 다시 진행할까요?' })
    await reopen.getByRole('button', { name: '다시 진행', exact: true }).click()
    await expect(reopen).toBeHidden()
    await expect(page.getByRole('button', { name: '프로젝트 종료' })).toBeVisible()

    await page.goto(`/projects?q=${code}`)
    await expect(page.getByRole('link', { name })).toBeVisible()
  })
})
