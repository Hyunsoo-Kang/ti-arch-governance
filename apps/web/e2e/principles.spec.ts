import { type Browser, expect, type Page, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantArchitect, login, uniqueEmail } from './support'

async function makeArchitect(name: string): Promise<{ email: string; phone: string }> {
  const email = uniqueEmail('e2e-prn')
  const phone = await createUser(email, name)
  await grantArchitect(email, 'TA', 'FIN')
  return { email, phone }
}

async function architect(page: Page, name: string): Promise<void> {
  const { email, phone } = await makeArchitect(name)
  await login(page, email, phone)
}

const box = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true })

/** 실행형 원칙(principle@2)의 필수 구역을 채운다(원칙·문제·효과·한다·확인 질문·영향) */
async function fillRequired(
  page: Page,
  statement = '새 시스템은 관리형 서비스를 먼저 검토한다.',
): Promise<void> {
  await box(page, '원칙').fill(statement)
  await box(page, '해결하는 문제').fill('직접 설치한 미들웨어의 패치가 늦어 운영 부담이 크다.')
  await box(page, '기대 효과 1').fill('운영 부담을 줄인다.')
  await box(page, '이렇게 한다 1').fill('설계 단계에서 관리형 서비스를 먼저 후보로 올린다.')
  await box(page, '준수 확인 질문 1').fill('관리형 대안을 검토한 기록이 있는가?')
  await box(page, '조직').fill('운영팀은 패치 대신 비용 모니터링을 맡는다.')
}

async function newDraft(page: Page, name: string): Promise<string> {
  await page.goto('/principles/new')
  await page.getByLabel('원칙 이름').fill(name)
  await page.getByRole('button', { name: '초안 만들기' }).click()
  await page.waitForURL(/\/edit$/)
  return /PRN-TA-\d{4}/.exec(page.url())?.[0] ?? ''
}

async function draftWithContent(page: Page, name: string): Promise<string> {
  const code = await newDraft(page, name)
  await fillRequired(page)
  await expect(page.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })
  return code
}

async function approvedPrinciple(
  browser: Browser,
  author: Page,
  input: { name: string; statement: string },
): Promise<string> {
  const reviewerName = `승인자${Date.now().toString(36)}`
  const reviewer = await makeArchitect(reviewerName)
  const created = await author.request.post('/api/v1/principles', {
    data: {
      area: 'TA',
      name: input.name,
      scope: { kind: 'divisions', codes: ['FIN'] },
      statement: input.statement,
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
  const requested = await author.request.post(`/api/v1/principles/${code}/versions/1/review-request`, {
    data: { reviewerIds: [reviewerId] },
  })
  expect(requested.status(), await requested.text()).toBe(201)
  const context = await browser.newContext()
  const page = await context.newPage()
  await login(page, reviewer.email, reviewer.phone)
  const decided = await page.request.post(`/api/v1/principles/${code}/versions/1/decisions`, {
    data: { decision: 'approve' },
  })
  expect(decided.status(), await decided.text()).toBe(200)
  await context.close()
  return code
}

test.describe('원칙 (002)', () => {
  // 작성자·검토자 여러 명을 만들고 로그인해 승인까지 가는 시나리오라 느린 러너에서 60초를 넘길 수 있다
  test.describe.configure({ timeout: 120_000 })

  test('아키텍트가 원칙 초안을 만들고 실행형 구역을 쓰면 자동 저장된다 (US1, 010)', async ({ page }) => {
    await architect(page, '원칙작성자')
    await page.getByRole('link', { name: '원칙 목록' }).click()
    await page.getByRole('main').getByRole('link', { name: '새 원칙' }).click()
    await expect(page.getByRole('radio', { name: 'TA' })).toHaveAttribute('aria-checked', 'true')
    const name = `E2E 원칙 ${Date.now().toString(36)}`
    await page.getByLabel('원칙 이름').fill(name)
    await page.getByRole('button', { name: '초안 만들기' }).click()
    await page.waitForURL(/\/principles\/PRN-TA-\d{4}\/edit$/)

    await expect(page.getByRole('progressbar', { name: '필수 구역 진행' })).toHaveAttribute(
      'aria-valuenow',
      '1',
    )
    await fillRequired(page)
    await expect(page.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })
    await expect(page.getByRole('progressbar', { name: '필수 구역 진행' })).toHaveAttribute(
      'aria-valuenow',
      '7',
    )
    await expectNoA11yViolations(page)

    await page.reload()
    await expect(box(page, '해결하는 문제')).toHaveValue(
      '직접 설치한 미들웨어의 패치가 늦어 운영 부담이 크다.',
    )
    await expect(box(page, '이렇게 한다 1')).toHaveValue('설계 단계에서 관리형 서비스를 먼저 후보로 올린다.')
    await page.getByRole('link', { name: '상세 보기' }).click()
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
    await expect(page.getByText('운영 부담을 줄인다.')).toBeVisible()
  })

  test('필수 구역이 빈 초안은 검토 요청이 그 구역 이름으로 막히고 채우면 요청되며 상세에 한다/하지 않는다가 보인다 (US2, 010)', async ({
    page,
  }) => {
    const reviewerName = `구역검토${Date.now().toString(36)}`
    await makeArchitect(reviewerName)
    await architect(page, '구역작성자')
    const code = await newDraft(page, `구역 ${Date.now().toString(36)}`)
    await box(page, '원칙').fill('새 시스템은 관리형 서비스를 먼저 검토한다.')
    await expect(page.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })

    await page.getByRole('button', { name: '검토 요청' }).click()
    const dialog = page.getByRole('dialog', { name: '검토 요청' })
    await dialog.getByRole('checkbox', { name: new RegExp(reviewerName) }).check()
    await dialog.getByRole('button', { name: /1명에게 검토 요청/ }).click()
    await expect(dialog.getByText(/검토 요청 전에 .*해결하는 문제.*준수 확인 질문/)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(/\/edit$/)

    await fillRequired(page)
    await box(page, '이렇게 하지 않는다 1').fill('관리형 대안이 있는데 VM에 DB를 직접 설치하지 않는다.')
    await expect(page.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })
    await page.getByRole('button', { name: '검토 요청' }).click()
    await dialog.getByRole('checkbox', { name: new RegExp(reviewerName) }).check()
    await dialog.getByRole('button', { name: /1명에게 검토 요청/ }).click()
    await page.waitForURL(new RegExp(`/principles/${code}\\?v=1$`))

    await expect(page.getByRole('heading', { name: '이렇게 한다', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: '이렇게 하지 않는다', exact: true })).toBeVisible()
    await expect(page.getByText('관리형 대안이 있는데 VM에 DB를 직접 설치하지 않는다.')).toBeVisible()
    await expect(page.getByRole('heading', { name: '준수 확인 질문' })).toBeVisible()
    await expect(page.getByText('예외 없음')).toBeVisible()
    await expectNoA11yViolations(page)
  })

  test('두 탭에서 같은 초안을 고치면 나중 탭에 충돌 대화상자가 뜬다 (US1-3)', async ({ page, context }) => {
    await architect(page, '충돌작성자')
    await page.goto('/principles/new')
    await page.getByLabel('원칙 이름').fill(`충돌 ${Date.now().toString(36)}`)
    await page.getByRole('button', { name: '초안 만들기' }).click()
    await page.waitForURL(/\/edit$/)
    const other = await context.newPage()
    await other.goto(page.url())

    await box(page, '해결하는 문제').fill('첫 탭의 문제')
    await expect(page.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })
    await box(other, '해결하는 문제').fill('둘째 탭의 문제')
    const dialog = other.getByRole('dialog', { name: '다른 변경이 먼저 저장됐어요' })
    await expect(dialog).toBeVisible({ timeout: 10_000 })
    await expectNoA11yViolations(other)
    await dialog.getByRole('button', { name: '내 변경으로 덮어쓰기' }).click()
    await expect(other.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })
    await page.reload()
    await expect(box(page, '해결하는 문제')).toHaveValue('둘째 탭의 문제')
  })

  test('검토자를 지정해 요청하고 검토자가 댓글을 남긴 뒤 승인하면 승인된다 (US2)', async ({
    page,
    browser,
  }) => {
    const reviewerName = `검토자${Date.now().toString(36)}`
    const reviewer = await makeArchitect(reviewerName)
    await architect(page, '요청작성자')
    const code = await draftWithContent(page, `검토 ${Date.now().toString(36)}`)

    await page.getByRole('button', { name: '검토 요청' }).click()
    const dialog = page.getByRole('dialog', { name: '검토 요청' })
    await dialog.getByRole('checkbox', { name: new RegExp(reviewerName) }).check()
    await expectNoA11yViolations(page)
    await dialog.getByRole('button', { name: /1명에게 검토 요청/ }).click()
    await page.waitForURL(new RegExp(`/principles/${code}\\?v=1$`))
    await expect(page.getByText('검토 중').first()).toBeVisible()
    await expect(page.getByText('0/1 승인')).toBeVisible()

    const other = await (await browser.newContext()).newPage()
    await login(other, reviewer.email, reviewer.phone)
    await other.goto(`/principles/${code}`)
    await other.getByLabel('새 댓글').fill('시사점에 예시를 더해 주세요')
    await other.getByRole('button', { name: '남기기' }).click()
    await expect(other.getByText('해결 안 됨 1개')).toBeVisible()
    await other.getByRole('button', { name: '승인', exact: true }).click()
    await expect(other.getByText(/해결되지 않은 댓글이 1개/)).toBeVisible()
    await expectNoA11yViolations(other)
    const decided = other.waitForResponse((r) => r.url().includes('/decisions') && r.status() === 200)
    await other.getByRole('button', { name: '그래도 승인' }).click()
    await decided
    await expect(other.getByText('승인됨').first()).toBeVisible()

    await page.reload()
    await expect(page.getByText('승인됨').first()).toBeVisible()
    await expect(page.getByRole('button', { name: '검토 요청' })).toHaveCount(0)
  })

  test('목록을 거르고 주소로 공유하며 상세에서 인용을 복사하고 버전을 비교한다 (US3)', async ({
    page,
    browser,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await architect(page, '조회자')
    const tag = Date.now().toString(36)
    const code = await approvedPrinciple(browser, page, {
      name: `조회 원칙 ${tag}`,
      statement: `고유어 ${tag} 를 포함한 서술`,
    })

    await page.goto('/principles')
    await page.getByRole('combobox', { name: /^아키텍처 영역/ }).click()
    await page.getByRole('option', { name: 'TA' }).click()
    await page.getByRole('combobox', { name: /^상태/ }).click()
    await page.getByRole('option', { name: '승인' }).click()
    await page.getByLabel('이름·ID·본문 검색').fill(tag)
    await page.getByLabel('이름·ID·본문 검색').press('Enter')
    await expect(page.getByRole('link', { name: new RegExp(`조회 원칙 ${tag}`) })).toBeVisible()
    await expect(page).toHaveURL(/area=TA/)
    await expect(page).toHaveURL(/status=approved/)
    await expectNoA11yViolations(page)
    await page.reload()
    await expect(page.getByRole('combobox', { name: '아키텍처 영역 TA' })).toBeVisible()
    await expect(page.getByRole('link', { name: new RegExp(`조회 원칙 ${tag}`) })).toBeVisible()

    await page.getByRole('link', { name: new RegExp(`조회 원칙 ${tag}`) }).click()
    await page.getByRole('button', { name: new RegExp(`${code}@v1`) }).click()
    // 복사는 비동기라 클립보드가 채워질 때까지 기다린다(부하가 크면 바로 읽으면 이전 값)
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe(`${code}@v1 조회 원칙 ${tag}`)
    await expectNoA11yViolations(page)
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.reload()
    await expectNoA11yViolations(page)
    await page.goto(`/principles/${code}/compare`)
    await expectNoA11yViolations(page)
    await page.emulateMedia({ colorScheme: 'light' })

    await page.keyboard.press('ControlOrMeta+k')
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.type(code)
    await expect(page.getByRole('dialog').getByRole('option', { name: new RegExp(code) })).toBeVisible({
      timeout: 10_000,
    })
    await page.keyboard.press('Escape')
  })

  test('승인된 원칙의 개정 초안을 승인하면 v2가 현재본이 되고 v1은 대체된다 (US4)', async ({
    page,
    browser,
  }) => {
    await architect(page, '개정작성자')
    const tag = Date.now().toString(36)
    const code = await approvedPrinciple(browser, page, { name: `개정 원칙 ${tag}`, statement: '처음 서술' })
    await page.goto(`/principles/${code}`)
    await page.getByRole('button', { name: '개정 초안 만들기' }).click()
    await page.waitForURL(new RegExp(`/principles/${code}/edit\\?v=2$`))
    await box(page, '원칙').fill('개정한 서술')
    await expect(page.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })

    const reviewerName = `개정검토${Date.now().toString(36)}`
    const reviewer = await makeArchitect(reviewerName)
    await page.getByRole('button', { name: '검토 요청' }).click()
    const dialog = page.getByRole('dialog', { name: '검토 요청' })
    await dialog.getByRole('checkbox', { name: new RegExp(reviewerName) }).check()
    await dialog.getByRole('button', { name: /1명에게 검토 요청/ }).click()
    await page.waitForURL(new RegExp(`/principles/${code}\\?v=2$`))

    const other = await (await browser.newContext()).newPage()
    await login(other, reviewer.email, reviewer.phone)
    const decided = await other.request.post(`/api/v1/principles/${code}/versions/2/decisions`, {
      data: { decision: 'approve' },
    })
    expect(decided.status()).toBe(200)

    await page.goto(`/principles/${code}`)
    await expect(page.getByText('개정한 서술')).toBeVisible()
    const history = page
      .getByRole('region', { name: '버전 이력' })
      .or(page.locator('section', { hasText: '버전 이력' }))
    await expect(history.getByText('대체됨').first()).toBeVisible()
    await page.goto(`/principles/${code}?v=1`)
    await expect(page.getByText('이 버전은 대체되었습니다.')).toBeVisible()
    await expectNoA11yViolations(page)
  })

  test('카탈로그에서 영역별 원칙을 읽고 키보드로 순서를 바꾸며 워터마크가 찍힌 인쇄본을 연다 (US5)', async ({
    page,
    browser,
  }) => {
    await architect(page, '카탈로그관리자')
    const tag = Date.now().toString(36)
    const first = await approvedPrinciple(browser, page, {
      name: `카탈로그 첫째 ${tag}`,
      statement: '첫째 서술',
    })
    const second = await approvedPrinciple(browser, page, {
      name: `카탈로그 둘째 ${tag}`,
      statement: '둘째 서술',
    })

    await page.goto('/principles/catalog')
    await page.getByRole('radio', { name: /^TA/ }).click()
    await page.getByRole('button', { name: new RegExp(`카탈로그 둘째 ${tag}`) }).click()
    await expect(page.getByRole('heading', { name: `카탈로그 둘째 ${tag}`, level: 2 })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`p=${second}`))
    await expectNoA11yViolations(page)

    await page.getByRole('link', { name: '순서 편집' }).click()
    await page.getByRole('radio', { name: '기술 아키텍처' }).click()
    const order = page.getByRole('list', { name: /기술 아키텍처 원칙 순서/ }).getByRole('listitem')
    // 카탈로그 순서는 전체 공용이라, 병렬 테스트가 승인한 원칙이 둘 사이에 끼어도 맞도록 바로 위 항목과 자리를 바꿨는지 본다
    const items = async () => (await order.allInnerTexts()).map((n) => n.replace(/^\s*\d+\s*/, ''))
    const before = await items()
    const above = before[before.findIndex((n) => n.includes(`카탈로그 둘째 ${tag}`)) - 1] ?? ''
    const handle = page.getByRole('button', { name: `카탈로그 둘째 ${tag} 옮기기` })
    await handle.focus()
    const saved = page.waitForResponse(
      (r) => r.url().includes('/principles/catalog/moves') && r.status() === 204,
    )
    await page.keyboard.press('Space')
    await page.waitForTimeout(150)
    await page.keyboard.press('ArrowUp')
    await page.waitForTimeout(250)
    await page.keyboard.press('Space')
    await saved
    await expectNoA11yViolations(page)
    await page.reload()
    await page.getByRole('radio', { name: '기술 아키텍처' }).click()
    const after = await items()
    const moved = after.findIndex((n) => n.includes(`카탈로그 둘째 ${tag}`))
    expect(after[moved + 1]).toBe(above)

    await page.goto(`/principles/${first}/print`)
    await expect(page.getByText(/내부용 · 반출자 카탈로그관리자/).first()).toBeVisible()
    await expect(page.getByRole('heading', { name: `카탈로그 첫째 ${tag}`, level: 1 })).toBeVisible()
  })

  test('검토자는 내 할 일에서 원칙 검토 요청을 보고 승인하면 할 일이 사라진다 (US6)', async ({
    page,
    browser,
  }) => {
    const reviewerName = `할일검토${Date.now().toString(36)}`
    const reviewer = await makeArchitect(reviewerName)
    await architect(page, '할일작성자')
    const tag = Date.now().toString(36)
    const created = await page.request.post('/api/v1/principles', {
      data: {
        area: 'TA',
        name: `할 일 원칙 ${tag}`,
        scope: { kind: 'divisions', codes: ['FIN'] },
        statement: '서술',
        problem: '해결하는 문제',
        benefits: ['기대 효과'],
        dos: ['이렇게 한다'],
        checks: ['지켰는가?'],
        impacts: { organization: '조직 영향', technology: '', cost: '' },
      },
    })
    const { code } = (await created.json()) as { code: string }
    const candidates = (await (
      await page.request.get(`/api/v1/principles/${code}/versions/1/reviewer-candidates`)
    ).json()) as { userId: string; name: string }[]
    await page.request.post(`/api/v1/principles/${code}/versions/1/review-request`, {
      data: { reviewerIds: [candidates.find((c) => c.name === reviewerName)?.userId] },
    })

    const other = await (await browser.newContext()).newPage()
    await login(other, reviewer.email, reviewer.phone)
    const work = other.getByRole('link', { name: new RegExp(`${code}@v1`) }).first()
    await expect(work).toBeVisible()
    await expect(other.getByText('원칙 검토 요청').first()).toBeVisible()
    await work.click()
    await other.waitForURL(new RegExp(`/principles/${code}`))
    await other.getByRole('button', { name: '승인', exact: true }).click()
    await expect(other.getByText('승인됨').first()).toBeVisible()
    await other.goto('/')
    await expect(other.getByRole('link', { name: new RegExp(`${code}@v1`) })).toHaveCount(0)
  })
})
