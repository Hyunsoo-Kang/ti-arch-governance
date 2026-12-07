import { expect, type Page, test } from '@playwright/test'
import {
  approveVersion,
  createUser,
  type E2eUser,
  expectNoA11yViolations,
  expectStatus,
  grantArchitect,
  grantRole,
  openAs,
  prohibitingBaseline,
  uniqueEmail,
} from './support'

type User = E2eUser

async function makeUser(name: string, grant?: { area: 'TA'; division: string }): Promise<User> {
  const email = uniqueEmail('e2e-adr')
  const phone = await createUser(email, name)
  if (grant) await grantArchitect(email, grant.area, grant.division)
  return { email, phone }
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
    const authorUser = await makeUser(`결정작성${tag}`, { area: 'TA', division: 'FIN' })
    const reviewerUser = await makeUser(reviewerName, { area: 'TA', division: 'FIN' })
    const salesUser = await makeUser(`결정영업${tag}`)
    await grantRole(salesUser.email, 'sales', 'FIN')
    const author = await openAs(browser, authorUser)
    const reviewer = await openAs(browser, reviewerUser)
    const bsl = await prohibitingBaseline(reviewer, author, `결정작성${tag}`, 'CentOS', 'ADR')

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
    // '기준선 예외' 표시는 검토 요청 때부터 있어 승인 완료 신호가 못 된다 — 승인 응답을 기다린 뒤 영업이 본다
    const decided = reviewer.waitForResponse(
      (r) =>
        r.request().method() === 'POST' &&
        r.url().includes(`/api/v1/adrs/${code}/`) &&
        r.url().endsWith('/decisions'),
    )
    await reviewer.getByRole('button', { name: '승인' }).click()
    await expectStatus(await decided, 200)
    await expect(reviewer.getByText('기준선 예외').first()).toBeVisible()

    const sales = await openAs(browser, salesUser)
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
    const deliveryUser = await makeUser(`제안작성${tag}`)
    await grantRole(deliveryUser.email, 'delivery', 'FIN')
    const architectUser = await makeUser(architectName, { area: 'TA', division: 'FIN' })
    const reviewerUser = await makeUser(reviewerName, { area: 'TA', division: 'FIN' })
    const delivery = await openAs(browser, deliveryUser)
    const architect = await openAs(browser, architectUser, 'dark')
    const reviewer = await openAs(browser, reviewerUser)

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
    // 새 기술 등록은 관리자·아키텍트만 할 수 있어 제안자에게는 등록 선택지가 없다
    const techField = delivery.getByRole('combobox', { name: '기술 추가' })
    await techField.fill(`없는기술${tag}`)
    await expect(delivery.getByText('맞는 기술이 없습니다')).toBeVisible()
    await expect(delivery.getByRole('button', { name: /새 기술로 등록/ })).toHaveCount(0)
    await techField.fill('')

    await architect.goto(`/adrs/${code}`)
    await expect(architect.getByText('넘겨받기 대기 중인 제안입니다').first()).toBeVisible()
    await architect.getByRole('button', { name: '담당자로 넘겨받기' }).click()
    await expect(architect.getByRole('button', { name: '검토 요청' }).first()).toBeVisible({
      timeout: 10_000,
    })
    await expectNoA11yViolations(architect)
    await approveVersion('adrs', code, 1, architect, reviewer, reviewerName)

    // 개정 초안에서 결정을 바꾸면 막힌다(D13)
    await expectStatus(await architect.request.post(`/api/v1/adrs/${code}/revisions`), 201)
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
    await approveVersion('adrs', next, 1, architect, reviewer, reviewerName)

    await architect.goto(`/adrs/${code}`)
    await expect(architect.getByText(`이 ADR은 ${next}로 대체되었습니다`)).toBeVisible()
    await expectNoA11yViolations(architect)
  })
})
