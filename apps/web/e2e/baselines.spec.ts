import { type Browser, expect, type Page, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantArchitect, grantRole, login, uniqueEmail } from './support'

async function makeUser(
  name: string,
  grant?: { area: 'TA'; division: string },
): Promise<{ email: string; phone: string }> {
  const email = uniqueEmail('e2e-bsl')
  const phone = await createUser(email, name)
  if (grant) await grantArchitect(email, grant.area, grant.division)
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
      problem: '해결하는 문제',
      benefits: ['기대 효과'],
      dos: ['이렇게 한다'],
      checks: ['지켰는가?'],
      impacts: { organization: '조직 영향', technology: '', cost: '' },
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

/** 승인된 기준선을 API로 만든다. */
async function approvedBaseline(
  author: Page,
  reviewer: Page,
  reviewerName: string,
  input: {
    name: string
    scope: Record<string, unknown>
    grounds: string[]
    base?: string
    items: { tech: string; level: string }[]
  },
): Promise<string> {
  const created = await author.request.post('/api/v1/baselines', {
    data: { area: 'TA', name: input.name, scope: input.scope },
  })
  expect(created.status(), await created.text()).toBe(201)
  const { code } = (await created.json()) as { code: string }
  // 기술 목록이 한 페이지(100개)를 넘으므로 이름으로 검색해 찾는다
  type Tech = { id: string; name: string; defaultCategory: { id: string } }
  const found = new Map<string, Tech | undefined>()
  for (const name of new Set(input.items.map((i) => i.tech))) {
    const page = (await (
      await author.request.get(`/api/v1/technologies?limit=20&q=${encodeURIComponent(name)}`)
    ).json()) as { items: Tech[] }
    found.set(
      name,
      page.items.find((t) => t.name === name),
    )
  }
  const pick = (name: string) => found.get(name)
  const version = (await (await author.request.get(`/api/v1/baselines/${code}/versions/1`)).json()) as {
    etag: string
  }
  const saved = await author.request.patch(`/api/v1/baselines/${code}/versions/1`, {
    headers: { 'If-Match': version.etag },
    data: {
      name: input.name,
      scope: input.scope,
      overview: '',
      grounds: input.grounds,
      base: input.base ?? null,
      items: input.items.map((i) => ({
        technologyId: pick(i.tech)?.id,
        categoryId: pick(i.tech)?.defaultCategory.id,
        level: i.level,
      })),
    },
  })
  expect(saved.status(), await saved.text()).toBe(200)
  const candidates = (await (
    await author.request.get(`/api/v1/baselines/${code}/versions/1/reviewer-candidates`)
  ).json()) as {
    userId: string
    name: string
  }[]
  const requested = await author.request.post(`/api/v1/baselines/${code}/versions/1/review-request`, {
    data: { reviewerIds: [candidates.find((c) => c.name === reviewerName)?.userId] },
  })
  expect(requested.status(), await requested.text()).toBe(201)
  const decided = await reviewer.request.post(`/api/v1/baselines/${code}/versions/1/decisions`, {
    data: { decision: 'approve', acknowledgeUnresolved: true },
  })
  expect(decided.status(), await decided.text()).toBe(200)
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
  // 여러 사용자·검토 단계를 거치는 시나리오라 CI(운영 빌드, 느린 러너)에서 60초를 넘길 수 있다
  test.describe.configure({ timeout: 180_000 })

  test('기준선을 쓰고 사전 검사를 통과해 전원 승인을 받으면 영업이 보고 항목을 인용한다 (US1·US2·US3)', async ({
    browser,
  }) => {
    const tag = Date.now().toString(36)
    const reviewerName = `기준선검토${tag}`
    const authorUser = await makeUser(`기준선작성${tag}`, { area: 'TA', division: 'FIN' })
    const reviewerUser = await makeUser(reviewerName, { area: 'TA', division: 'FIN' })
    const salesUser = await makeUser(`기준선영업${tag}`)
    await grantRole(salesUser.email, 'sales', 'FIN')
    const author = await as(browser, authorUser)
    const reviewer = await as(browser, reviewerUser)
    const prn = await approvedPrinciple(reviewer, author, `기준선작성${tag}`)

    await author.getByRole('link', { name: '기준선 목록' }).click()
    await author.getByRole('main').getByRole('link', { name: '새 기준선' }).click()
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
    // 편집 화면 주소(/edit)도 앞부분이 같으므로, 검토 요청이 저장돼 상세 화면으로 옮겨 간 뒤에만 넘어간다
    await author.waitForURL((url) => url.pathname === `/baselines/${code}`)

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

  test('기술 기준표는 부문 재정의를 보여 주고, 개정 초안은 번호를 이어받는다 (US4·US5)', async ({
    browser,
  }) => {
    const tag = Date.now().toString(36)
    const commonName = `공통검토${tag}`
    const finName = `금융검토${tag}`
    const commonA = await makeUser(`공통작성${tag}`, { area: 'TA', division: 'COMMON' })
    const commonB = await makeUser(commonName, { area: 'TA', division: 'COMMON' })
    const finA = await makeUser(`금융작성${tag}`, { area: 'TA', division: 'FIN' })
    const finB = await makeUser(finName, { area: 'TA', division: 'FIN' })
    const salesUser = await makeUser(`기준표영업${tag}`)
    await grantRole(salesUser.email, 'sales', 'FIN')
    const [ca, cb, fa, fb] = await Promise.all([
      as(browser, commonA),
      as(browser, commonB),
      as(browser, finA),
      as(browser, finB),
    ])
    const prnCreated = await ca.request.post('/api/v1/principles', {
      data: {
        area: 'TA',
        name: `공통 원칙 ${tag}`,
        scope: { kind: 'common' },
        statement: '서술',
        problem: '해결하는 문제',
        benefits: ['기대 효과'],
        dos: ['이렇게 한다'],
        checks: ['지켰는가?'],
        impacts: { organization: '조직 영향', technology: '', cost: '' },
      },
    })
    const { code: prn } = (await prnCreated.json()) as { code: string }
    const prnCandidates = (await (
      await ca.request.get(`/api/v1/principles/${prn}/versions/1/reviewer-candidates`)
    ).json()) as {
      userId: string
      name: string
    }[]
    await ca.request.post(`/api/v1/principles/${prn}/versions/1/review-request`, {
      data: { reviewerIds: [prnCandidates.find((c) => c.name === commonName)?.userId] },
    })
    await cb.request.post(`/api/v1/principles/${prn}/versions/1/decisions`, { data: { decision: 'approve' } })

    const base = await approvedBaseline(ca, cb, commonName, {
      name: `공통 기준선 ${tag}`,
      scope: { kind: 'common' },
      grounds: [`${prn}@v1`],
      items: [
        { tech: 'Oracle Database', level: 'allowed' },
        { tech: 'PostgreSQL', level: 'standard' },
      ],
    })
    const fin = await approvedBaseline(fa, fb, finName, {
      name: `금융 기준선 ${tag}`,
      scope: { kind: 'divisions', codes: ['FIN'] },
      grounds: [`${prn}@v1`],
      base: `${base}@v1`,
      items: [{ tech: 'Oracle Database', level: 'prohibited' }],
    })

    const sales = await as(browser, salesUser)
    await sales.goto('/baselines/radar?division=FIN')
    await expect(sales.getByRole('heading', { name: '기술 기준표' })).toBeVisible()
    const oracle = sales.getByRole('button', { name: new RegExp(`Oracle Database.*${fin}`) })
    await expect(oracle).toContainText('재정의 · 공통은 허용')
    await oracle.click()
    await expect(
      sales.getByRole('complementary').getByRole('link', { name: new RegExp(`${fin}@v1 #1`) }),
    ).toBeVisible()
    await expectNoA11yViolations(sales)

    await fa.goto(`/baselines/${fin}`)
    await fa.getByRole('button', { name: '개정 초안 만들기' }).click()
    await fa.waitForURL(new RegExp(`/baselines/${fin}/edit\\?v=2`))
    await expect(fa.getByText('#1', { exact: true })).toBeVisible()
    await expect(fa.getByText(`${prn}@v1`)).toBeVisible()
  })

  test('세부 분류의 스펙을 적고, 동작 기반 기술 제안과 관계 경고를 본다 (US7)', async ({ browser }) => {
    const tag = Date.now().toString(36)
    const author = await as(browser, await makeUser(`스펙작성${tag}`, { area: 'TA', division: 'FIN' }))
    const created = await author.request.post('/api/v1/baselines', {
      data: { area: 'TA', name: `스펙 기준선 ${tag}`, scope: { kind: 'divisions', codes: ['FIN'] } },
    })
    expect(created.status(), await created.text()).toBe(201)
    const { code } = (await created.json()) as { code: string }
    await author.goto(`/baselines/${code}/edit`)

    await author.getByRole('button', { name: '항목 추가' }).click()
    await chooseTechnology(author, 0, 'Amazon EC2')
    await expect(author.getByRole('combobox', { name: /^소분류 컴퓨팅/ })).toBeVisible()
    await author.getByLabel(/^vCPU/).fill('4')
    await author.getByLabel(/^메모리/).fill('16')

    await author.getByRole('button', { name: '항목 추가' }).click()
    await chooseTechnology(author, 1, 'Spring Boot')
    await author.getByRole('button', { name: 'Java (동작 기반)' }).click()
    await expect(author.getByRole('combobox', { name: '기술' }).nth(2)).toHaveValue('Java')
    await author
      .getByRole('combobox', { name: /^채택 수준/ })
      .nth(2)
      .click()
    await author.getByRole('option', { name: '금지' }).click()

    await expect(author.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })
    await author.reload()
    await expect(author.getByText(/Spring Boot의 동작 기반 Java/)).toBeVisible()
    await expectNoA11yViolations(author)

    await author.goto(`/baselines/${code}`)
    await expect(author.getByText('vCPU ≥ 4', { exact: true })).toBeVisible()
    await expect(author.getByText('메모리 ≥ 16GB', { exact: true })).toBeVisible()
    await expect(author.getByRole('link', { name: 'Java' }).first()).toBeVisible()
  })
})
