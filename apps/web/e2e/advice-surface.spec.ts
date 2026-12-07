import { expect, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantRole, login, uniqueEmail } from './support'

test.describe('AI가 구성하는 권고 결과 화면 (009, 헌장 IV)', () => {
  test.describe.configure({ timeout: 180_000 })

  test('기술 중심 권고는 기술 판정이 먼저, 보기 전환·같은 배치·ADR 초안 버튼', async ({ browser }) => {
    const email = uniqueEmail('e2e-surface')
    const phone = await createUser(email, '화면수행')
    await grantRole(email, 'delivery', 'FIN')
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)

    const created = await page.request.post('/api/v1/advisor/requests', {
      data: {
        kind: 'advice',
        requirement: '정산 배치를 CentOS 서버에서 돌리고 Oracle DB를 쓴다',
        divisionCode: 'FIN',
      },
    })
    expect(created.status(), await created.text()).toBe(202)
    const { id } = (await created.json()) as { id: string }
    await page.goto(`/advisor/${id}`)

    const view = page.getByRole('radiogroup', { name: '결과 보기 방식' })
    await expect(view).toBeVisible({ timeout: 60_000 })
    await expect(view.getByRole('radio', { name: 'AI 배치' })).toHaveAttribute('aria-checked', 'true')
    // 각본 배치: 기술 판정 구획이 첫 구획
    const headings = page.getByRole('main').getByRole('heading', { level: 2 })
    await expect(headings.first()).toContainText('먼저 확인할 기술 판정')
    await expect(page.getByRole('table').first()).toBeVisible()
    await expectNoA11yViolations(page)

    // 기본 보기 ↔ AI 배치
    await view.getByRole('radio', { name: '기본 보기' }).click()
    await expect(page.getByRole('heading', { name: '기술 권고' })).toBeVisible()
    await view.getByRole('radio', { name: 'AI 배치' }).click()
    await expect(headings.first()).toContainText('먼저 확인할 기술 판정')

    // 다시 열어도 같은 배치
    await page.reload()
    await expect(page.getByRole('main').getByRole('heading', { level: 2 }).first()).toContainText(
      '먼저 확인할 기술 판정',
    )

    // 배치의 버튼 → 007 ADR 초안 미리보기(주장 미리 선택)
    await page.getByRole('button', { name: '결정 초안 만들기' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('checkbox', { checked: true }).first()).toBeVisible()
  })

  test('검사를 통과하지 못한 부분은 버리고 나머지 항목을 붙인다', async ({ browser }) => {
    const email = uniqueEmail('e2e-surface-bad')
    const phone = await createUser(email, '화면검사')
    await grantRole(email, 'delivery', 'FIN')
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)
    const created = await page.request.post('/api/v1/advisor/requests', {
      data: {
        kind: 'advice',
        requirement: '정산 배치 OS를 정한다 #scenario:bad-layout',
        divisionCode: 'FIN',
      },
    })
    const { id } = (await created.json()) as { id: string }
    await page.goto(`/advisor/${id}`)
    await expect(page.getByRole('radiogroup', { name: '결과 보기 방식' })).toBeVisible({ timeout: 60_000 })
    await expect(page.getByRole('button', { name: '모두 지우기' })).toHaveCount(0)
  })

  test('ADR을 만들 수 없는 영업 사용자에게는 초안 만들기 버튼이 없다', async ({ browser }) => {
    const email = uniqueEmail('e2e-surface-sales')
    const phone = await createUser(email, '화면영업')
    await grantRole(email, 'sales', 'FIN')
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)
    const created = await page.request.post('/api/v1/advisor/requests', {
      data: {
        kind: 'advice',
        requirement: '정산 배치를 CentOS 서버에서 돌리고 Oracle DB를 쓴다',
        divisionCode: 'FIN',
      },
    })
    expect(created.status(), await created.text()).toBe(202)
    const { id } = (await created.json()) as { id: string }
    await page.goto(`/advisor/${id}`)

    const view = page.getByRole('radiogroup', { name: '결과 보기 방식' })
    await expect(view).toBeVisible({ timeout: 60_000 })
    await expect(page.getByRole('button', { name: '다시 생성' }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: /초안 만들기/ })).toHaveCount(0)
    await view.getByRole('radio', { name: '기본 보기' }).click()
    await expect(page.getByRole('heading', { name: '기술 권고' })).toBeVisible()
    await expect(page.getByRole('button', { name: /초안 만들기/ })).toHaveCount(0)
  })
})
