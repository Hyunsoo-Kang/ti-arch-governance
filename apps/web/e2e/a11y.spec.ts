import { expect, type Locator, type Page, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantAdmin, lastSmsCode, uniqueEmail } from './support'

async function tabTo(page: Page, target: Locator, limit = 60): Promise<void> {
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press('Tab')
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return
  }
  throw new Error(`Tab ${limit}번 안에 도달하지 못함`)
}

const SHELL = [
  { path: '/', heading: /님/ },
  { path: '/admin/users', heading: '사용자 관리' },
  { path: '/admin/audit', heading: '감사 이력' },
  { path: '/admin/taxonomy', heading: '분류 관리' },
  { path: '/principles', heading: '아키텍처 원칙' },
  { path: '/principles/catalog', heading: '원칙 카탈로그' },
  { path: '/baselines', heading: '아키텍처 기준선' },
  { path: '/baselines/radar', heading: '기술 기준표' },
  { path: '/adrs', heading: '아키텍처 결정(ADR)' },
  { path: '/adrs/timeline', heading: '결정 타임라인' },
  { path: '/reviews', heading: '아키텍처 리뷰' },
  { path: '/admin/review-gates', heading: '리뷰 게이트' },
  { path: '/compliance', heading: '컴플라이언스 현황판' },
  { path: '/compliance/assessments', heading: '컴플라이언스 평가' },
  { path: '/compliance/campaigns', heading: '평가 회차' },
  { path: '/admin/compliance-templates', heading: '평가표' },
  { path: '/projects', heading: '프로젝트' },
  { path: '/advisor', heading: '권고 이력' },
  { path: '/advisor/new', heading: '새 아키텍처 권고' },
  { path: '/admin/ai', heading: 'AI 설정' },
]

test.describe('접근성', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`로그인·가입 화면에 axe 위반이 없다 (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme })
      for (const path of ['/login', '/signup']) {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expectNoA11yViolations(page)
      }
    })
  }

  test('관리자가 키보드만으로 로그인하고 관리 화면을 오간다', async ({ page }) => {
    const email = uniqueEmail('e2e-a11y-admin')
    const phone = createUser(email, '키보드관리자')
    grantAdmin(email)

    await page.goto('/login')
    await tabTo(page, page.getByLabel('회사 이메일'))
    await page.keyboard.type(email)
    await page.keyboard.press('Enter')
    const code = page.getByLabel('문자 인증 코드')
    await expect(code).toBeFocused()
    await page.keyboard.type(lastSmsCode(phone))
    await page.waitForURL((url) => url.pathname === '/')

    for (const name of ['사용자 관리', '감사 이력', '분류 관리']) {
      await tabTo(page, page.getByRole('link', { name, exact: true }))
      await page.keyboard.press('Enter')
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    }

    await page.keyboard.press('ControlOrMeta+k')
    await expect(page.getByRole('dialog').getByRole('combobox')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  for (const scheme of ['light', 'dark'] as const) {
    test(`셸 화면 전체에 axe 위반이 없다 (${scheme})`, async ({ page }) => {
      // 셸 화면 20여 개를 axe로 차례로 검사한다(006에서 컴플라이언스 화면 5개 추가). 기본 60초로는 빠듯하다
      test.setTimeout(120_000)
      const email = uniqueEmail(`e2e-a11y-${scheme}`)
      // 같은 DB에서 라이트·다크·재시도가 겹쳐도 링크 이름이 하나만 잡히도록 이름을 고유하게 한다
      const name = `접근성관리자${scheme}${Date.now().toString(36)}`
      const phone = createUser(email, name)
      grantAdmin(email)
      await page.emulateMedia({ colorScheme: scheme })
      await page.goto('/login')
      await page.getByLabel('회사 이메일').fill(email)
      await page.getByRole('button', { name: '인증 코드 받기' }).click()
      await page.getByLabel('문자 인증 코드').fill(lastSmsCode(phone))
      await page.waitForURL((url) => url.pathname === '/')

      for (const { path, heading } of SHELL) {
        await page.goto(path)
        await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible()
        await expectNoA11yViolations(page)
      }
      // 시스템 게이트 현황(005 FR-033): 아무 시스템이나 하나 골라 연다
      const systems = (await (await page.request.get('/api/v1/systems?limit=1')).json()) as {
        items: { id: string; name: string }[]
      }
      const system = systems.items[0]
      if (system) {
        await page.goto(`/systems/${system.id}/reviews?name=${encodeURIComponent(system.name)}`)
        await expect(page.getByRole('heading', { name: system.name }).first()).toBeVisible()
        await expectNoA11yViolations(page)
        // 시스템 컴플라이언스 탭(006 FR-044)
        await page.goto(`/systems/${system.id}/compliance`)
        await expect(page.getByRole('heading', { name: system.name }).first()).toBeVisible()
        await expectNoA11yViolations(page)
      }
      await page.goto('/admin/users')
      await page.getByLabel('이름·이메일 검색').fill(email)
      await page.keyboard.press('Enter')
      await page.getByRole('link', { name }).click()
      await expect(page.getByRole('heading', { name })).toBeVisible()
      await expectNoA11yViolations(page)
    })
  }
})
