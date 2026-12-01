import { type Browser, expect, type Page, test } from '@playwright/test'
import {
  createUser,
  expectNoA11yViolations,
  grantAdmin,
  grantArchitect,
  grantRole,
  login,
  uniqueEmail,
} from './support'

type User = { email: string; phone: string; name: string }

function makeUser(name: string): User {
  const email = uniqueEmail('e2e-cmp')
  const phone = createUser(email, name)
  return { email, phone, name }
}

async function as(browser: Browser, user: User, scheme: 'light' | 'dark' = 'light'): Promise<Page> {
  const page = await (await browser.newContext({ colorScheme: scheme })).newPage()
  await login(page, user.email, user.phone)
  return page
}

async function ok(response: { status(): number; text(): Promise<string> }, status: number) {
  expect(response.status(), await response.text()).toBe(status)
}

const NOTE = '근거를 확인한 결과 기준에 미달합니다'

function inMonths(months: number): string {
  const d = new Date(Date.now() + 9 * 3_600_000)
  d.setUTCMonth(d.getUTCMonth() + months)
  return d.toISOString().slice(0, 10)
}

test.describe('아키텍처 컴플라이언스 평가 (006, 헌장 IV)', () => {
  // 여섯 사람이 차례로 배정·점검·판정·결재하는 시나리오라 느린 러너에서 60초를 넘길 수 있다
  test.describe.configure({ timeout: 300_000 })

  test('회차 시작 → 자가 점검 제출 → 판정(미준수·예외) → 시정 조치 → 2단계 결재로 예외 승인·등급 → 영업은 결과만', async ({
    browser,
  }) => {
    const tag = Date.now().toString(36)
    const adminUser = makeUser(`점검관리${tag}`)
    grantAdmin(adminUser.email)
    const deliveryUser = makeUser(`점검수행${tag}`)
    grantRole(deliveryUser.email, 'delivery', 'FIN')
    const taUser = makeUser(`평가TA${tag}`)
    grantArchitect(taUser.email, 'TA', 'FIN')
    const ta2User = makeUser(`결재TA${tag}`)
    grantArchitect(ta2User.email, 'TA', 'FIN')
    const aaUser = makeUser(`결재AA${tag}`)
    grantArchitect(aaUser.email, 'AA', 'FIN')
    const salesUser = makeUser(`점검영업${tag}`)
    grantRole(salesUser.email, 'sales', 'FIN')

    const admin = await as(browser, adminUser)
    const delivery = await as(browser, deliveryUser)
    const ta = await as(browser, taUser)
    const ids = async (page: Page) =>
      ((await (await page.request.get('/api/v1/me')).json()) as { id: string }).id
    const [deliveryId, taId, ta2Id, aaId] = [
      await ids(delivery),
      await ids(ta),
      await ids(await as(browser, ta2User)),
      await ids(await as(browser, aaUser)),
    ]

    // 준비(API): 평가표(항목 3개, 결재선 TA → 영역 무관), 시스템, 회차(대상 1개)
    const template = await admin.request.post('/api/v1/compliance/templates', {
      data: {
        name: `E2E 정기 점검 ${tag}`,
        items: [
          { question: '로그를 중앙에서 수집하나요?', required: true, evidenceRequired: false },
          { question: '백업 복구 훈련을 했나요?', required: false, evidenceRequired: false },
          { question: '접근 로그를 1년 보관하나요?', required: false, evidenceRequired: false },
        ],
        stages: [
          { name: 'TA 검토', area: 'TA' },
          { name: '최종 승인', area: null },
        ],
      },
    })
    await ok(template, 201)
    const templateId = ((await template.json()) as { id: string }).id
    const sys = await delivery.request.post('/api/v1/systems', {
      data: { name: `E2E 점검 시스템 ${tag}`, divisionCode: 'FIN' },
    })
    await ok(sys, 201)
    const systemId = ((await sys.json()) as { id: string }).id
    const campaign = await admin.request.post('/api/v1/compliance/campaigns', {
      data: {
        name: `E2E 회차 ${tag}`,
        dueOn: inMonths(2),
        templateId,
        divisionCodes: ['FIN'],
        targets: [{ systemId, assessorId: taId, selfCheckerId: deliveryId }],
      },
    })
    await ok(campaign, 201)
    const campaignId = ((await campaign.json()) as { id: string }).id

    // 1. 관리자: 회차 화면에서 시작한다
    await admin.goto(`/compliance/campaigns/${campaignId}`)
    await expectNoA11yViolations(admin)
    await admin.getByRole('button', { name: '회차 시작' }).click()
    await expect(admin.getByText('회차를 시작했습니다')).toBeVisible({ timeout: 20_000 })
    const detail = (await (await admin.request.get(`/api/v1/compliance/campaigns/${campaignId}`)).json()) as {
      targets: { assessmentCode: string | null }[]
    }
    const code = detail.targets[0]?.assessmentCode ?? ''
    expect(code).toMatch(/^CMP-\d{4,}$/)

    // 2. 수행팀: 자가 점검(모두 충족) → 제출
    await delivery.goto(`/compliance/${code}/self-check`)
    const groups = delivery.getByRole('radiogroup')
    await expect(groups.first()).toBeVisible()
    const count = await groups.count()
    for (let i = 0; i < count; i++)
      await groups.nth(i).getByRole('radio', { name: '충족', exact: true }).click()
    await expect(delivery.getByRole('status').filter({ hasText: '저장됨' }).first()).toBeVisible({
      timeout: 15_000,
    })
    await expectNoA11yViolations(delivery)
    await delivery.getByRole('button', { name: '자가 점검 제출' }).click()
    await delivery.getByRole('dialog').getByRole('button', { name: '제출', exact: true }).click()
    await delivery.waitForURL((url) => url.pathname === `/compliance/${code}`, { timeout: 15_000 })
    await expect(delivery.getByRole('heading', { level: 1 }).first()).toBeVisible()
    const submitted = (await (
      await delivery.request.get(`/api/v1/compliance/assessments/${code}/versions/1`)
    ).json()) as { selfCheck: { submittedAt: string | null } }
    expect(submitted.selfCheck.submittedAt).not.toBeNull()
    await expectNoA11yViolations(delivery)

    // 3. 평가 담당: 판정(K-2 미준수, K-3 자체 예외) + 시정 조치 → 결재 요청
    await ta.goto(`/compliance/${code}/judge`)
    await expect(ta.getByRole('radiogroup').first()).toBeVisible()
    await expectNoA11yViolations(ta)
    const version = (await (
      await ta.request.get(`/api/v1/compliance/assessments/${code}/versions/1`)
    ).json()) as {
      etag: string
    }
    await ok(
      await ta.request.patch(`/api/v1/compliance/assessments/${code}/versions/1/judgment`, {
        headers: { 'If-Match': version.etag },
        data: {
          items: [
            { key: 'K-1', judgment: { value: 'compliant' } },
            { key: 'K-2', judgment: { value: 'noncompliant', note: NOTE } },
            {
              key: 'K-3',
              judgment: { value: 'exception', note: NOTE },
              exception: { kind: 'own', reason: '저장소 이전 일정 때문에 한시 유예', expiresOn: inMonths(6) },
            },
          ],
        },
      }),
      200,
    )
    await ok(
      await ta.request.post(`/api/v1/compliance/assessments/${code}/actions`, {
        data: { title: '백업 복구 훈련', itemKeys: ['K-2'], assigneeId: deliveryId, dueOn: inMonths(1) },
      }),
      201,
    )
    await ok(
      await ta.request.post(`/api/v1/compliance/assessments/${code}/versions/1/review-request`, {
        data: {
          stages: [
            { order: 1, userId: ta2Id },
            { order: 2, userId: aaId },
          ],
        },
      }),
      204,
    )

    // 4. 1단계(TA)·2단계(AA) 결재 — 화면에서 승인
    const ta2 = await as(browser, ta2User)
    await ta2.goto(`/compliance/${code}`)
    await expect(ta2.getByText('결재 차례입니다')).toBeVisible()
    await ta2.getByRole('button', { name: '승인', exact: true }).click()
    await expect(ta2.getByText('결재 차례입니다')).toBeHidden({ timeout: 15_000 })

    const aa = await as(browser, aaUser, 'dark')
    await aa.goto(`/compliance/${code}`)
    await expect(aa.getByText('결재 차례입니다')).toBeVisible()
    await expectNoA11yViolations(aa)
    await aa.getByRole('button', { name: '승인', exact: true }).click()
    await expect(aa.getByText('결재 차례입니다')).toBeHidden({ timeout: 15_000 })
    await aa.reload()
    await expect(aa.getByText('예외 승인').first()).toBeVisible()
    const result = (await (await aa.request.get(`/api/v1/compliance/assessments/${code}`)).json()) as {
      stage: string
      rate: number
      grade: string
    }
    expect(result).toMatchObject({ stage: 'waived', rate: 667, grade: 'partial' })
    await expect(aa.getByText('66.7%').first()).toBeVisible()

    // 5. 영업: 결과만 보이고 판정 의견·예외 사유·조치 내용은 없다
    for (const scheme of ['light', 'dark'] as const) {
      const sales = await as(browser, salesUser, scheme)
      await sales.goto(`/compliance/${code}`)
      await expect(sales.getByText('결과만 보입니다')).toBeVisible()
      await expect(sales.getByText(NOTE)).toHaveCount(0)
      await expect(sales.getByText('저장소 이전 일정 때문에 한시 유예')).toHaveCount(0)
      await expect(sales.getByText('백업 복구 훈련')).toHaveCount(0)
      await expectNoA11yViolations(sales)
      await sales.context().close()
    }

    // 현황판·목록에서 같은 등급이 보인다
    await ta.goto(`/compliance?campaignId=${campaignId}`)
    await expect(ta.getByRole('heading', { name: '컴플라이언스 현황판' })).toBeVisible()
    await expectNoA11yViolations(ta)
    await ta.goto(`/compliance/assessments?campaignId=${campaignId}`)
    await expect(ta.getByRole('row').filter({ hasText: code }).getByRole('link').first()).toBeVisible()
    await expectNoA11yViolations(ta)
  })
})
