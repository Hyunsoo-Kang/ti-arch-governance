import { expect, type Page, test } from '@playwright/test'
import {
  createUser,
  expectNoA11yViolations,
  grantAdmin,
  grantArchitect,
  grantRole,
  login,
  uniqueEmail,
} from './support'

const SHOT = process.env['E2E_SHOT_DIR']

/** 결과는 AI 배치가 기본이다. 007 다섯 구역을 보려면 "기본 보기"로 바꾼다 */
async function openBasicView(page: Page): Promise<void> {
  const view = page.getByRole('radiogroup', { name: '결과 보기 방식' })
  await expect(view).toBeVisible({ timeout: 60_000 })
  await view.getByRole('radio', { name: '기본 보기' }).click()
  await expect(page.getByRole('heading', { name: '기술 권고' })).toBeVisible()
}

test.describe('AI 아키텍처 권고 (007, 헌장 IV)', () => {
  test.describe.configure({ timeout: 180_000 })

  test('요구사항 → 범위 확인 → 권고(인용) → 이력', async ({ browser }) => {
    const email = uniqueEmail('e2e-adv')
    const phone = await createUser(email, '권고수행')
    await grantRole(email, 'delivery', 'FIN')
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)

    await page.goto('/advisor/new')
    await expect(page.getByRole('heading', { name: '새 아키텍처 권고' })).toBeVisible()
    await expectNoA11yViolations(page)
    await page
      .getByRole('textbox', { name: '요구사항' })
      .fill('정산 배치를 CentOS 서버에서 돌리고 Oracle DB를 쓴다. 담당 010-1234-5678')
    await page.getByRole('button', { name: '권고 받기' }).click()
    await page.waitForURL(/\/advisor\/[0-9a-f-]{36}$/)

    await expect(page.getByRole('heading', { name: '부문·프로젝트를 확인해 주세요' })).toBeVisible({
      timeout: 30_000,
    })
    if (SHOT) await page.screenshot({ path: `${SHOT}/1-scope.png`, fullPage: true })
    await expectNoA11yViolations(page)
    await page.getByRole('button', { name: '이 범위로 조사' }).click()

    await openBasicView(page)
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

  test('그림 파일은 원본 전송 확인 뒤에 요청된다', async ({ browser }) => {
    const email = uniqueEmail('e2e-adv-file')
    const phone = await createUser(email, '첨부수행')
    await grantRole(email, 'delivery', 'FIN')
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)
    await page.goto('/advisor/new')
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
    await page
      .locator('input[type=file]')
      .setInputFiles({ name: '구성도.png', mimeType: 'image/png', buffer: png })
    const consent = page.getByRole('checkbox', { name: '그림을 가리지 않고 원본으로 보내는 데 동의' })
    await expect(consent).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('button', { name: '권고 받기' })).toBeDisabled()
    await consent.click()
    await page.getByRole('combobox', { name: /^사업부문/ }).click()
    await page.getByRole('option', { name: '금융' }).click()
    await page.getByRole('button', { name: '권고 받기' }).click()
    await page.waitForURL(/\/advisor\/[0-9a-f-]{36}$/)
    await openBasicView(page)
    await expect(page.getByRole('link', { name: /구성도\.png/ })).toBeVisible()
  })

  test('권고로 ADR 초안을 만들고 편집기에서 AI 점검을 돌린다', async ({ browser }) => {
    const email = uniqueEmail('e2e-adv-adr')
    const phone = await createUser(email, '권고아키')
    await grantArchitect(email, 'TA', 'FIN')
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)
    await page.goto('/advisor/new')
    await page.getByRole('textbox', { name: '요구사항' }).fill('정산 배치 서버 OS와 DB를 정한다')
    await page.getByRole('combobox', { name: /^사업부문/ }).click()
    await page.getByRole('option', { name: '금융' }).click()
    await page.getByRole('button', { name: '권고 받기' }).click()
    await openBasicView(page)

    await page.getByRole('button', { name: 'ADR 초안 만들기' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('checkbox').first().click()
    await dialog.getByRole('button', { name: '미리보기' }).click()
    await expect(dialog.getByLabel('제목')).not.toHaveValue('')
    await expectNoA11yViolations(page)
    await dialog.getByRole('button', { name: '초안 만들기' }).click()
    await page.waitForURL(/\/adrs\/ADR-\d+\/edit/)

    await expect(page.getByRole('heading', { name: 'AI 점검' })).toBeVisible()
    await page.getByRole('button', { name: 'AI 점검' }).click()
    await expect(
      page.getByText(/마지막 점검|지적할 내용이 없습니다|빠진 근거|기준선 어긋남/).first(),
    ).toBeVisible({ timeout: 60_000 })
    await expectNoA11yViolations(page)
  })

  test('관리자가 AI 기능을 끄면 메뉴가 사라지고 다시 켜면 돌아온다', async ({ browser }) => {
    const email = uniqueEmail('e2e-adv-admin')
    const phone = await createUser(email, 'AI관리')
    await grantAdmin(email)
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)
    const toggle = async (on: boolean) => {
      await page.goto('/admin/ai')
      const box = page.getByRole('switch', { name: 'AI 기능 사용' })
      if ((await box.getAttribute('aria-checked')) !== String(on)) await box.click()
      await page.getByRole('button', { name: '저장' }).click()
      await expect
        .poll(
          async () =>
            ((await (await page.request.get('/api/v1/advisor/status')).json()) as { enabled: boolean })
              .enabled,
        )
        .toBe(on)
    }
    try {
      await toggle(false)
      await page.goto('/')
      await expect(page.getByRole('link', { name: '새 권고' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'AI 메뉴' })).toHaveCount(0)
    } finally {
      await toggle(true)
    }
    await page.goto('/')
    await expect(page.getByRole('link', { name: '새 권고' }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'AI 메뉴' })).toBeVisible()
    await page.goto('/admin/ai')
    await page.getByRole('radio', { name: '현황' }).click()
    await expect(page.getByText('근거 확인률').first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'AI 채팅' })).toBeVisible()
    await expectNoA11yViolations(page)
  })
})
