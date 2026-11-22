import { type Browser, expect, type Page, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantArchitect, grantRole, login, uniqueEmail } from './support'

function makeUser(name: string, grant?: { area: 'TA'; division: string }): { email: string; phone: string } {
  const email = uniqueEmail('e2e-bsl')
  const phone = createUser(email, name)
  if (grant) grantArchitect(email, grant.area, grant.division)
  return { email, phone }
}

async function as(browser: Browser, user: { email: string; phone: string }): Promise<Page> {
  const page = await (await browser.newContext()).newPage()
  await login(page, user.email, user.phone)
  return page
}

/** 근거로 쓸 승인 원칙을 API로 만든다(작성자 author, 검토자 reviewer). */
async function approvedPrinciple(author: Page, reviewer: Page, reviewerName: string): Promise<string> {
  const created = await author.request.post('/api/v1/principles', {
    data: {
      area: 'TA',
      name: `근거 원칙 ${Date.now().toString(36)}`,
      scope: { kind: 'divisions', codes: ['FIN'] },
      statement: '관리형 서비스를 먼저 검토한다.',
      rationale: '근거',
      implications: '시사점',
    },
  })
  expect(created.status(), await created.text()).toBe(201)
  const { code } = (await created.json()) as { code: string }
  const candidates = (await (
    await author.request.get(`/api/v1/principles/${code}/versions/1/reviewer-candidates`)
  ).json()) as { userId: string; name: string }[]
  const reviewerId = candidates.find((c) => c.name === reviewerName)?.userId
  expect(
    (
      await author.request.post(`/api/v1/principles/${code}/versions/1/review-request`, {
        data: { reviewerIds: [reviewerId] },
      })
    ).status(),
  ).toBe(201)
  expect(
    (
      await reviewer.request.post(`/api/v1/principles/${code}/versions/1/decisions`, {
        data: { decision: 'approve' },
      })
    ).status(),
  ).toBe(200)
  return code
}

async function chooseTechnology(page: Page, row: number, name: string, create = false): Promise<void> {
  const box = page.getByRole('combobox', { name: '기술' }).nth(row)
  await box.fill(name)
  if (create) {
    await page.getByRole('button', { name: `새 기술로 등록: ${name}` }).click()
    await page.getByRole('button', { name: '등록', exact: true }).click()
  } else {
    await page
      .getByRole('option', { name: new RegExp(`^${name}`) })
      .first()
      .click()
  }
}

test.describe('기준선 (003)', () => {
  test('기준선을 쓰고 사전 검사를 통과해 전원 승인을 받으면 영업이 보고 항목을 인용한다 (US1·US2·US3)', async ({
    browser,
  }) => {
    const tag = Date.now().toString(36)
    const reviewerName = `기준선검토${tag}`
    const authorUser = makeUser(`기준선작성${tag}`, { area: 'TA', division: 'FIN' })
    const reviewerUser = makeUser(reviewerName, { area: 'TA', division: 'FIN' })
    const salesUser = makeUser(`기준선영업${tag}`)
    grantRole(salesUser.email, 'sales', 'FIN')
    const author = await as(browser, authorUser)
    const reviewer = await as(browser, reviewerUser)
    const prn = await approvedPrinciple(reviewer, author, `기준선작성${tag}`)

    await author.getByRole('link', { name: '기준선 목록' }).click()
    await author.getByRole('link', { name: '새 기준선' }).click()
    await author.getByLabel('기준선 이름').fill(`E2E 기준선 ${tag}`)
    await author.getByRole('button', { name: '초안 만들기' }).click()
    await author.waitForURL(/\/baselines\/BSL-TA-\d{4}\/edit$/)
    const code = /BSL-TA-\d{4}/.exec(author.url())?.[0] ?? ''

    await author.getByRole('button', { name: '항목 추가' }).click()
    await chooseTechnology(author, 0, 'PostgreSQL')
    await author.getByLabel('최소 버전').first().fill('14')
    await author.getByRole('button', { name: '항목 추가' }).click()
    await chooseTechnology(author, 1, `사내프레임워크${tag}`, true)
    await expect(author.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })
    await expect(author.getByText('근거 원칙을 채워 주세요')).toBeVisible()
    await expect(author.getByText('#2', { exact: true })).toBeVisible()

    await author.getByLabel('원칙 검색').click()
    await author.getByLabel('원칙 검색').fill(prn)
    await author.getByRole('button', { name: new RegExp(prn) }).click()
    await expect(author.getByText('근거 원칙을 채워 주세요')).toHaveCount(0, { timeout: 10_000 })
    await author.reload()
    await expect(author.getByText(`${prn}@v1`)).toBeVisible()
    await expectNoA11yViolations(author)

    await author.getByRole('button', { name: '검토 요청' }).click()
    await author.getByRole('dialog').getByText(reviewerName).click()
    await author.getByRole('dialog').getByRole('button', { name: '검토 요청' }).click()
    await author.waitForURL(new RegExp(`/baselines/${code}`))

    await reviewer.goto(`/baselines/${code}`)
    await reviewer.getByRole('button', { name: '승인' }).click()
    await expect(reviewer.getByText('승인').first()).toBeVisible()

    const sales = await as(browser, salesUser)
    await sales.goto('/baselines?q=postgres')
    await expect(sales.getByRole('link', { name: `E2E 기준선 ${tag}` })).toBeVisible()
    await sales.goto(`/baselines/${code}/v/1#item-1`)
    await expect(sales.getByRole('heading', { name: `E2E 기준선 ${tag}` })).toBeVisible()
    await expect(sales.getByRole('button', { name: `항목 인용 복사 ${code}@v1 #1 PostgreSQL` })).toBeVisible()
    await expectNoA11yViolations(sales)
  })
})
