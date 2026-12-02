import { type Browser, expect, type Page, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantArchitect, grantRole, login, uniqueEmail } from './support'

type User = { email: string; phone: string }

function makeUser(name: string, grant?: { area: 'TA'; division: string }): User {
  const email = uniqueEmail('e2e-adr')
  const phone = createUser(email, name)
  if (grant) grantArchitect(email, grant.area, grant.division)
  return { email, phone }
}

async function as(browser: Browser, user: User, scheme: 'light' | 'dark' = 'light'): Promise<Page> {
  const page = await (await browser.newContext({ colorScheme: scheme })).newPage()
  await login(page, user.email, user.phone)
  return page
}

async function ok(response: { status(): number; text(): Promise<string> }, status: number) {
  expect(response.status(), await response.text()).toBe(status)
}

/** 이름으로 공유 기술을 찾는다(기술 목록이 한 페이지를 넘는다) */
async function technology(
  page: Page,
  name: string,
): Promise<{ id: string; defaultCategory: { id: string } }> {
  const found = (await (
    await page.request.get(`/api/v1/technologies?limit=20&q=${encodeURIComponent(name)}`)
  ).json()) as { items: { id: string; name: string; defaultCategory: { id: string } }[] }
  const tech = found.items.find((t) => t.name === name)
  expect(tech, name).toBeTruthy()
  return tech as { id: string; defaultCategory: { id: string } }
}

/** 리뷰어 이름으로 후보 id를 찾아 검토 요청하고 리뷰어가 승인한다(원칙·기준선·ADR 공용 경로) */
async function approve(
  area: 'principles' | 'baselines' | 'adrs',
  code: string,
  versionNo: number,
  author: Page,
  reviewer: Page,
  reviewerName: string,
) {
  const candidates = (await (
    await author.request.get(`/api/v1/${area}/${code}/versions/${versionNo}/reviewer-candidates`)
  ).json()) as { userId: string; name: string }[]
  await ok(
    await author.request.post(`/api/v1/${area}/${code}/versions/${versionNo}/review-request`, {
      data: { reviewerIds: [candidates.find((c) => c.name === reviewerName)?.userId] },
    }),
    201,
  )
  await ok(
    await reviewer.request.post(`/api/v1/${area}/${code}/versions/${versionNo}/decisions`, {
      data: { decision: 'approve', acknowledgeUnresolved: true },
    }),
    200,
  )
}

/** 금지 기술 하나가 든 금융·TA 승인 기준선(근거 원칙 포함)을 API로 만든다 */
async function prohibitingBaseline(author: Page, reviewer: Page, reviewerName: string, tech: string) {
  const prn = await author.request.post('/api/v1/principles', {
    data: {
      area: 'TA',
      name: `ADR 근거 원칙 ${Date.now().toString(36)}`,
      scope: { kind: 'divisions', codes: ['FIN'] },
      statement: '검증된 기술을 쓴다.',
      problem: '해결하는 문제',
      benefits: ['기대 효과'],
      dos: ['이렇게 한다'],
      checks: ['지켰는가?'],
      impacts: { organization: '조직 영향', technology: '', cost: '' },
    },
  })
  await ok(prn, 201)
  const prnCode = ((await prn.json()) as { code: string }).code
  await approve('principles', prnCode, 1, author, reviewer, reviewerName)

  const created = await author.request.post('/api/v1/baselines', {
    data: {
      area: 'TA',
      name: `ADR 기준선 ${Date.now().toString(36)}`,
      scope: { kind: 'divisions', codes: ['FIN'] },
    },
  })
  await ok(created, 201)
  const { code } = (await created.json()) as { code: string }
  const found = await technology(author, tech)
  const v = (await (await author.request.get(`/api/v1/baselines/${code}/versions/1`)).json()) as {
    etag: string
    name: string
  }
  await ok(
    await author.request.patch(`/api/v1/baselines/${code}/versions/1`, {
      headers: { 'If-Match': v.etag },
      data: {
        name: v.name,
        scope: { kind: 'divisions', codes: ['FIN'] },
        overview: '',
        grounds: [`${prnCode}@v1`],
        base: null,
        items: [{ technologyId: found.id, categoryId: found.defaultCategory.id, level: 'prohibited' }],
      },
    }),
    200,
  )
  await approve('baselines', code, 1, author, reviewer, reviewerName)
  return code
}

/** 편집기에서 대안 두 개를 쓰고 첫 대안을 결정으로 고른다 */
async function writeOptions(page: Page) {
  await page.getByRole('button', { name: '대안 추가' }).click()
  await page.getByRole('button', { name: '대안 추가' }).click()
  await page.getByPlaceholder('대안 이름').nth(0).fill('기존 런타임 유지')
  await page.getByPlaceholder('대안 이름').nth(1).fill('새 런타임으로 이전')
  await page.getByRole('button', { name: '이 대안으로 결정' }).first().click()
}

test.describe('ADR (004)', () => {
  // 여러 사용자·검토 단계를 거치는 시나리오라 느린 러너에서 60초를 넘길 수 있다
  test.describe.configure({ timeout: 180_000 })

  test('금지 기술을 쓰는 ADR은 예외 사유와 기준선 검토자로 전원 승인되고, 영업이 보고 인용한다 (US1·US2·US3)', async ({
    browser,
  }) => {
    const tag = Date.now().toString(36)
    const reviewerName = `결정검토${tag}`
    const authorUser = makeUser(`결정작성${tag}`, { area: 'TA', division: 'FIN' })
    const reviewerUser = makeUser(reviewerName, { area: 'TA', division: 'FIN' })
    const salesUser = makeUser(`결정영업${tag}`)
    grantRole(salesUser.email, 'sales', 'FIN')
    const author = await as(browser, authorUser)
    const reviewer = await as(browser, reviewerUser)
    const bsl = await prohibitingBaseline(reviewer, author, `결정작성${tag}`, 'CentOS')

    await author.goto('/adrs/new')
    await expectNoA11yViolations(author)
    await author.getByLabel('ADR 제목').fill(`E2E 결정 ${tag}`)
    await author.getByRole('button', { name: '초안 만들기' }).click()
    await author.waitForURL(/\/adrs\/ADR-\d{4}\/edit$/)
    const code = /ADR-\d{4}/.exec(author.url())?.[0] ?? ''

    await author
      .getByRole('textbox', { name: /배경/ })
      .first()
      .fill('레거시 정산 배치가 CentOS에서만 동작한다.')
    await writeOptions(author)
    await author.getByRole('combobox', { name: '기술 추가' }).fill('CentOS')
    await author
      .getByRole('option', { name: /^CentOS/ })
      .first()
      .click()
    await expect(author.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })
    await expect(author.getByText(`${bsl}@v1 #1`).first()).toBeVisible({ timeout: 10_000 })
    await expectNoA11yViolations(author)

    await author.getByRole('button', { name: '검토 요청' }).click()
    const dialog = author.getByRole('dialog')
    await expect(dialog.getByText('기준선과 어긋나는 기술이 있어 예외 사유가 필요합니다')).toBeVisible()
    await dialog.getByText(reviewerName).click()
    // 이 검토자가 기준선 검토자 요건을 모두 채운다(남은 "검토자 필요"가 없다)
    await expect(dialog.getByText('충족').first()).toBeVisible()
    await expect(dialog.getByText('검토자 필요')).toHaveCount(0)
    await dialog.getByLabel(/예외 사유/).fill('정산 라이브러리 교체 전까지 한시 사용합니다')
    await dialog.getByRole('button', { name: /명에게 검토 요청/ }).click()
    await author.waitForURL((url) => url.pathname === `/adrs/${code}`)

    await reviewer.goto(`/adrs/${code}`)
    await reviewer.getByRole('button', { name: '승인' }).click()
    await expect(reviewer.getByText('기준선 예외').first()).toBeVisible()

    const sales = await as(browser, salesUser)
    await sales.goto(`/adrs?q=${encodeURIComponent(`E2E 결정 ${tag}`)}`)
    await expect(sales.getByRole('link', { name: `E2E 결정 ${tag}` })).toBeVisible()
    await sales.goto(`/adrs/${code}`)
    await expect(sales.getByRole('heading', { name: `E2E 결정 ${tag}` })).toBeVisible()
    await expect(sales.getByText('기존 런타임 유지').first()).toBeVisible()
    await expectNoA11yViolations(sales)
  })

  test('수행팀 제안을 아키텍트가 넘겨받고, 승인 후 결정은 개정 대신 새 ADR로 대체한다 (US1·US4)', async ({
    browser,
  }) => {
    const tag = Date.now().toString(36)
    const architectName = `제안담당${tag}`
    const reviewerName = `대체검토${tag}`
    const deliveryUser = makeUser(`제안작성${tag}`)
    grantRole(deliveryUser.email, 'delivery', 'FIN')
    const architectUser = makeUser(architectName, { area: 'TA', division: 'FIN' })
    const reviewerUser = makeUser(reviewerName, { area: 'TA', division: 'FIN' })
    const delivery = await as(browser, deliveryUser)
    const architect = await as(browser, architectUser, 'dark')
    const reviewer = await as(browser, reviewerUser)

    await delivery.goto('/adrs/new')
    await expect(delivery.getByText('제안으로 만들어집니다')).toBeVisible()
    // 제안자는 모든 영역을 고를 수 있다. 넘겨받을 아키텍트와 같은 TA로 만든다
    await delivery.getByRole('radio', { name: 'TA' }).click()
    await delivery.getByLabel('ADR 제목').fill(`E2E 제안 ${tag}`)
    await delivery.getByRole('button', { name: '초안 만들기' }).click()
    await delivery.waitForURL(/\/adrs\/ADR-\d{4}\/edit$/)
    const code = /ADR-\d{4}/.exec(delivery.url())?.[0] ?? ''
    await delivery.getByRole('textbox', { name: /배경/ }).first().fill('주문 이벤트 전달 방식을 정해야 한다.')
    await writeOptions(delivery)
    await expect(delivery.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })
    await expect(delivery.getByRole('button', { name: '검토 요청' })).toHaveCount(0)

    await architect.goto(`/adrs/${code}`)
    await expect(architect.getByText('넘겨받기 대기 중인 제안입니다').first()).toBeVisible()
    await architect.getByRole('button', { name: '담당자로 넘겨받기' }).click()
    await expect(architect.getByRole('button', { name: '검토 요청' }).first()).toBeVisible({
      timeout: 10_000,
    })
    await expectNoA11yViolations(architect)
    await approve('adrs', code, 1, architect, reviewer, reviewerName)

    // 개정 초안에서 결정을 바꾸면 막힌다(D13)
    await ok(await architect.request.post(`/api/v1/adrs/${code}/revisions`), 201)
    const v2 = (await (await architect.request.get(`/api/v1/adrs/${code}/versions/2`)).json()) as {
      etag: string
      title: string
      context: string
      options: { no: number; name: string }[]
    }
    const locked = await architect.request.patch(`/api/v1/adrs/${code}/versions/2`, {
      headers: { 'If-Match': v2.etag },
      data: {
        title: v2.title,
        scope: { kind: 'divisions', codes: ['FIN'] },
        context: v2.context,
        drivers: [],
        options: v2.options.map((o) => ({ no: o.no, name: o.name })),
        decision: { optionKey: 'no:2', rationale: '' },
        consequences: { positive: [], negative: [], risks: [] },
        technologyIds: [],
        systemIds: [],
        grounds: [],
        supersedes: [],
      },
    })
    expect(locked.status()).toBe(422)

    await architect.goto(`/adrs/${code}`)
    await architect.getByRole('button', { name: '새 ADR로 대체' }).click()
    await architect.waitForURL(/\/adrs\/ADR-\d{4}\/edit$/)
    const next = /ADR-\d{4}/.exec(architect.url())?.[0] ?? ''
    expect(next).not.toBe(code)
    await expect(architect.getByText(code).first()).toBeVisible()
    await approve('adrs', next, 1, architect, reviewer, reviewerName)

    await architect.goto(`/adrs/${code}`)
    await expect(architect.getByText(`이 ADR은 ${next}로 대체되었습니다`)).toBeVisible()
    await expectNoA11yViolations(architect)
  })
})
