import { expect, type Page, test } from '@playwright/test'
import {
  createUser,
  type E2eUser,
  ensureReviewGates,
  expectNoA11yViolations,
  expectStatus,
  grantArchitect,
  grantRole,
  openAs,
  prohibitingBaseline,
  uniqueEmail,
} from './support'

type User = E2eUser & { name: string }

async function makeUser(name: string): Promise<User> {
  const email = uniqueEmail('e2e-rev')
  const phone = await createUser(email, name)
  return { email, phone, name }
}

/** 체크리스트 항목마다 "충족"을 고르고, 증빙이 필요한 항목은 링크를 채운다 */
async function answerAll(page: Page) {
  const groups = page
    .getByRole('radiogroup')
    .filter({ has: page.getByRole('radio', { name: '충족', exact: true }) })
  const count = await groups.count()
  expect(count).toBeGreaterThan(0)
  for (let i = 0; i < count; i++) {
    const item = groups.nth(i).locator('xpath=ancestor::li[1]')
    await groups.nth(i).getByRole('radio', { name: '충족', exact: true }).click()
    await item
      .getByPlaceholder('미충족·해당 없음은 이유를, 충족은 근거를 적어 주세요')
      .fill('설계서에 반영했습니다')
    if (await item.getByText('증빙 필요', { exact: true }).count()) {
      await item.getByRole('button', { name: /증빙 링크 추가/ }).click()
      await item.getByLabel('이름 1').fill('설계서')
      await item.getByLabel('주소 1').fill('https://wiki.example.com/design')
    }
  }
}

test.describe('아키텍처 리뷰 (005)', () => {
  // 사용자 다섯 명이 차례로 결재·조치하는 시나리오라 느린 러너에서 60초를 넘길 수 있다
  test.describe.configure({ timeout: 240_000 })

  test('수행팀 요청 → 2단계 결재 → 기준선 후보 지적사항·조건부 통과 → 조치·종결 → 자동 통과, 영업은 진행만 (US1~US5)', async ({
    browser,
  }) => {
    await ensureReviewGates()
    const tag = Date.now().toString(36)
    const deliveryUser = await makeUser(`리뷰수행${tag}`)
    await grantRole(deliveryUser.email, 'delivery', 'FIN')
    const taUser = await makeUser(`리뷰TA${tag}`)
    await grantArchitect(taUser.email, 'TA', 'FIN')
    const ta2User = await makeUser(`기준검토${tag}`)
    await grantArchitect(ta2User.email, 'TA', 'FIN')
    const aaUser = await makeUser(`리뷰AA${tag}`)
    await grantArchitect(aaUser.email, 'AA', 'FIN')
    const salesUser = await makeUser(`리뷰영업${tag}`)
    await grantRole(salesUser.email, 'sales', 'FIN')

    const ta = await openAs(browser, taUser)
    const ta2 = await openAs(browser, ta2User)
    await prohibitingBaseline(ta, ta2, ta2User.name, 'CentOS', '리뷰')

    // 1. 수행팀: 시스템 등록(API) → 새 리뷰(새 회차·첫 게이트) → 설계 요약·기술·체크리스트 응답 → 결재 요청
    const delivery = await openAs(browser, deliveryUser)
    const systemName = `E2E 리뷰 시스템 ${tag}`
    const sys = await delivery.request.post('/api/v1/systems', {
      data: { name: systemName, divisionCode: 'FIN' },
    })
    await expectStatus(sys, 201)
    const systemId = ((await sys.json()) as { id: string }).id

    await delivery.goto(`/reviews/new?systemId=${systemId}&systemName=${encodeURIComponent(systemName)}`)
    await delivery
      .getByRole('radiogroup', { name: '리뷰 회차' })
      .getByRole('radio', { name: /새 회차/ })
      .click()
    await delivery.getByLabel('회차 이름').fill(`E2E ${tag} 1차`)
    await delivery.getByRole('radiogroup', { name: '게이트' }).getByRole('radio').first().click()
    await expectNoA11yViolations(delivery)
    await delivery.getByRole('button', { name: '리뷰 만들기' }).click()
    await delivery.waitForURL(/\/reviews\/REV-\d{4,}\/edit$/)
    const code = /REV-\d{4,}/.exec(delivery.url())?.[0] ?? ''

    await delivery
      .getByRole('textbox', { name: /설계 요약/ })
      .first()
      .fill('정산 배치를 시간 단위로 바꾼다.')
    await delivery.getByRole('combobox', { name: '기술 추가' }).fill('CentOS')
    await delivery
      .getByRole('option', { name: /^CentOS/ })
      .first()
      .click()
    await answerAll(delivery)
    await expect(delivery.getByRole('status').filter({ hasText: '저장됨' })).toBeVisible({ timeout: 10_000 })
    await expect(delivery.getByText('기준선과 어긋나는 기술')).toBeVisible({ timeout: 10_000 })
    await expectNoA11yViolations(delivery)

    await delivery.getByRole('button', { name: '결재 요청' }).click()
    const request = delivery.getByRole('dialog')
    await request.getByRole('radiogroup').nth(0).getByRole('radio', { name: taUser.name }).click()
    await request.getByRole('radiogroup').nth(1).getByRole('radio', { name: aaUser.name }).click()
    await request.getByRole('button', { name: '결재 요청' }).click()
    await delivery.waitForURL((url) => url.pathname === `/reviews/${code}`)
    await expect(delivery.getByText('결재 중').first()).toBeVisible()

    // 2. 1단계(TA) 승인
    await ta.goto(`/reviews/${code}`)
    await expect(ta.getByText('결재 차례입니다')).toBeVisible()
    await ta.getByRole('button', { name: '승인', exact: true }).click()
    await expect(ta.getByText('결재 차례입니다')).toBeHidden({ timeout: 10_000 })

    // 3. 2단계(AA): 기준선 어긋남 후보 → 지적사항 → 조건부 통과
    const aa = await openAs(browser, aaUser, 'dark')
    await aa.goto(`/reviews/${code}`)
    await expect(aa.getByText('결재 차례입니다')).toBeVisible()
    await expectNoA11yViolations(aa)
    await aa.getByRole('button', { name: '지적사항으로' }).first().click()
    const form = aa.getByRole('dialog')
    await expect(form.getByRole('textbox', { name: '제목' })).toHaveValue(/CentOS/)
    await form.getByRole('button', { name: '남기기' }).click()
    await expect(form).toBeHidden({ timeout: 10_000 })
    await expect(aa.getByText(/CentOS — 기준선 금지 기술 사용/).first()).toBeVisible()
    await aa.getByRole('radio', { name: /조건부 통과/ }).click()
    await aa.getByRole('button', { name: '승인', exact: true }).click()
    await expect(aa.getByText('조건부 통과').first()).toBeVisible({ timeout: 10_000 })

    // 4. 수행팀: 조치함
    await delivery.goto(`/reviews/${code}?finding=1`)
    await delivery.getByRole('button', { name: '조치함', exact: true }).click()
    const resolve = delivery.getByRole('dialog')
    await resolve.getByLabel('조치 내용(10자 이상)').fill('CentOS 대신 Rocky Linux로 바꿨습니다')
    await resolve.getByRole('button', { name: '조치함' }).click()
    await expect(resolve).toBeHidden({ timeout: 10_000 })

    // 5. 지적한 결재자: 종결 → 열린 지적사항이 없어 자동으로 통과
    await aa.goto(`/reviews/${code}?finding=1`)
    await aa.getByRole('button', { name: '종결', exact: true }).click()
    const close = aa.getByRole('dialog')
    await close.getByRole('button', { name: '종결' }).click()
    await expect(close).toBeHidden({ timeout: 10_000 })
    await aa.reload()
    await expect(aa.getByText('통과', { exact: true }).first()).toBeVisible()
    await expect(aa.getByText('조건부 통과')).toHaveCount(0)

    // 6. 영업: 진행만 보이고 설계 요약·지적사항 내용은 보이지 않는다(SC-007)
    for (const scheme of ['light', 'dark'] as const) {
      const sales = await openAs(browser, salesUser, scheme)
      await sales.goto(`/reviews/${code}`)
      await expect(sales.getByText('진행 상태만 볼 수 있습니다')).toBeVisible()
      await expect(sales.getByText('정산 배치를 시간 단위로 바꾼다.')).toHaveCount(0)
      await expect(sales.getByText(/CentOS — 기준선/)).toHaveCount(0)
      await expectNoA11yViolations(sales)
      await sales.context().close()
    }

    // 게이트 현황에서 첫 게이트가 통과로 보인다
    await delivery.goto(`/systems/${systemId}/reviews?name=${encodeURIComponent(systemName)}`)
    await expect(delivery.getByText('통과', { exact: true }).first()).toBeVisible()
    await expectNoA11yViolations(delivery)
  })
})
