import { expect, type Page, test } from '@playwright/test'
import {
  approvedAdr,
  createUser,
  expectNoA11yViolations,
  grantAdmin,
  grantArchitect,
  login,
  openAs,
  uniqueEmail,
} from './support'

const openChat = async (page: Page) => {
  await page.getByRole('button', { name: 'AI 메뉴' }).click()
  await page.getByRole('menuitem', { name: 'AI에게 묻기' }).click()
  const panel = page.getByRole('dialog', { name: 'AI 채팅' })
  await expect(panel).toBeVisible()
  return panel
}

const askIn = async (page: Page, question: string) => {
  const panel = page.getByRole('dialog', { name: 'AI 채팅' })
  await panel.getByLabel('거버넌스 데이터에 대해 물어보세요').fill(question)
  await panel.getByRole('button', { name: '보내기' }).click()
  // 각본 모델 답의 맺음 문단(⟦의견⟧)까지 오면 끝난 것
  await expect(panel.getByText('더 자세한 검토가 필요하면 새 권고를 요청하세요').last()).toBeVisible({
    timeout: 60_000,
  })
  await expect(panel.getByRole('button', { name: '도움됨' }).last()).toBeVisible({ timeout: 30_000 })
  return panel
}

test.describe('모든 화면의 AI 채팅 (008, 헌장 IV)', () => {
  test.describe.configure({ timeout: 180_000 })

  // 답이 인용할 승인 산출물이 있어야 한다(새 DB에는 없다)
  let adrCode = ''
  test.beforeAll(async ({ browser }) => {
    const tag = Date.now().toString(36)
    const reviewerName = `채팅검토${tag}`
    const architect = async (name: string) => {
      const email = uniqueEmail('e2e-chat-adr')
      const phone = await createUser(email, name)
      await grantArchitect(email, 'TA', 'FIN')
      return openAs(browser, { email, phone })
    }
    const author = await architect(`채팅작성${tag}`)
    const reviewer = await architect(reviewerName)
    adrCode = await approvedAdr(author, reviewer, reviewerName, `E2E 채팅 결정 ${tag}`)
    await Promise.all([author.context().close(), reviewer.context().close()])
  })

  test('아무 화면에서 묻고, 인용을 열어도 창과 답이 이어진다', async ({ browser }) => {
    const email = uniqueEmail('e2e-chat')
    const phone = await createUser(email, '채팅아키')
    await grantArchitect(email, 'TA', 'FIN')
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)

    await page.goto('/')
    await openChat(page)
    const panel = await askIn(page, '금융 부문 배치 서버 OS는 뭘 써야 해?')
    await expect(panel.getByText(/근거 확인 \d+\/\d+/).last()).toBeVisible()
    await expect(panel.getByRole('button', { name: '조사 단계 보기' }).first()).toBeVisible()
    await expectNoA11yViolations(page)

    const citation = panel.getByRole('link', { name: /^(PRN|BSL|ADR|REV|CMP)-/ }).first()
    await citation.click()
    await expect(page).toHaveURL(/\/(principles|baselines|adrs|reviews|compliance)\//)
    await expect(page.getByRole('dialog', { name: 'AI 채팅' })).toBeVisible()
    await expect(page.getByText('금융 부문 배치 서버 OS는 뭘 써야 해?')).toBeVisible()
  })

  test('ADR 상세에서 열면 그 ADR이 맥락으로 붙고, 뺄 수 있다', async ({ browser }) => {
    const email = uniqueEmail('e2e-chat-ctx')
    const phone = await createUser(email, '맥락아키')
    await grantArchitect(email, 'TA', 'FIN')
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)

    const code = adrCode
    await page.goto(`/adrs/${code}`)
    const panel = await openChat(page)
    const chips = panel.getByRole('list', { name: '보고 있는 화면' })
    await expect(chips.getByText(new RegExp(`${code}@v\\d+`))).toBeVisible()
    await askIn(page, '이 ADR 요약해 줘')
    await expect(panel.getByRole('link', { name: new RegExp(`^${code}@v\\d+`) }).first()).toBeVisible()

    await chips.getByRole('button', { name: /맥락 빼기$/ }).click()
    await expect(chips.getByText(new RegExp(`${code}@v\\d+`))).toHaveCount(0)
    await expectNoA11yViolations(page)
  })

  test('지난 대화를 다시 열어 이어 묻고, 보관한다', async ({ browser }) => {
    const email = uniqueEmail('e2e-chat-hist')
    const phone = await createUser(email, '이력아키')
    await grantArchitect(email, 'AA', 'FIN')
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)

    await page.goto('/')
    await openChat(page)
    await askIn(page, '첫 질문: 표준 OS 원칙 알려 줘')
    await page.reload()
    const panel = await openChat(page)
    await panel.getByRole('button', { name: '지난 대화' }).click()
    await panel.getByRole('button', { name: /^첫 질문: 표준 OS 원칙 알려 줘 \d{4}/ }).click()
    await expect(panel.getByText('첫 질문: 표준 OS 원칙 알려 줘')).toBeVisible()
    await askIn(page, '이어서: 예외는 어떻게 받아?')
    await expect(panel.getByRole('listitem').filter({ hasText: '이어서: 예외는 어떻게 받아?' })).toBeVisible()

    await panel.getByRole('button', { name: '지난 대화' }).click()
    await panel.getByRole('button', { name: /첫 질문: 표준 OS 원칙 알려 줘 보관/ }).click()
    await expect(panel.getByText('아직 대화가 없습니다')).toBeVisible()
  })

  test('관리자가 채팅 한도를 1로 줄이면 두 번째 질문은 거절된다', async ({ browser }) => {
    const email = uniqueEmail('e2e-chat-admin')
    const phone = await createUser(email, '채팅관리')
    await grantAdmin(email)
    const page = await (await browser.newContext()).newPage()
    await login(page, email, phone)
    const setLimit = async (n: number) => {
      const current = (await (await page.request.get('/api/v1/admin/ai/settings')).json()) as { etag: string }
      const res = await page.request.put('/api/v1/admin/ai/settings', {
        headers: { 'If-Match': current.etag },
        data: { chatDailyLimit: n },
      })
      expect(res.ok()).toBe(true)
    }
    try {
      await setLimit(1)
      await page.goto('/')
      await openChat(page)
      const panel = await askIn(page, '한도 안 질문')
      await panel.getByLabel('거버넌스 데이터에 대해 물어보세요').fill('한도 밖 질문')
      await panel.getByRole('button', { name: '보내기' }).click()
      await expect(panel.getByRole('alert').filter({ hasText: '오늘 AI 사용 한도' })).toBeVisible()
      await expect(panel.getByText('오늘 0회 남음')).toBeVisible()
    } finally {
      await setLimit(50)
    }
    await page.goto('/admin/ai')
    await expect(page.getByRole('spinbutton', { name: '사용자별 하루 채팅 질문 수' })).toHaveAttribute(
      'aria-valuenow',
      '50',
    )
  })
})
