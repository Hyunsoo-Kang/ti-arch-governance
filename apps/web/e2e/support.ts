import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { type Browser, expect, type Page } from '@playwright/test'
import { apiHelper } from './api-helper'

function allowedDomain(): string {
  const fromEnv = process.env['E2E_EMAIL_DOMAIN']
  if (fromEnv) return fromEnv
  try {
    const env = readFileSync(new URL('../../api/.env.local', import.meta.url), 'utf8')
    const line = /^ALLOWED_EMAIL_DOMAINS=(.+)$/m.exec(env)?.[1]
    return line?.split(',')[0]?.trim() || 'example.com'
  } catch {
    return 'example.com'
  }
}

export const DOMAIN = allowedDomain()

/** 드물게 쓰는 API 스크립트(시드 등)를 그대로 돌린다. 자주 쓰는 동작은 apiHelper(프로세스 하나 재사용)로 한다.
 *  자식의 stderr는 담아 둔다 — `.env.local`이 없는 CI에서 Node가 매번 찍는 안내를 감추고, 실패하면 던진 오류에 남는다 */
export function apiScript(script: string, ...args: string[]): string {
  return execFileSync('pnpm', ['--filter', 'api', '--silent', script, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}@${DOMAIN}`
}

export async function lastMailCode(email: string): Promise<string> {
  const out = String(await apiHelper('lastMail', email))
  const code = /인증 코드: (\d{6})/.exec(out)?.[1]
  if (!code) throw new Error(`코드를 찾지 못함: ${out}`)
  return code
}

export function uniquePhone(): string {
  const digits = String(Math.floor(Math.random() * 1e8)).padStart(8, '0')
  return `010-${digits.slice(0, 4)}-${digits.slice(4)}`
}

export async function createUser(email: string, name: string, phone = uniquePhone()): Promise<string> {
  await apiHelper('user', email, name, 'DTI', phone)
  return phone
}

export async function grantAdmin(email: string): Promise<void> {
  await apiHelper('grant', email, 'admin')
}

/** 새 DB(CI)에는 리뷰 게이트가 없다. 운영과 같은 기본 게이트 시드(seed:reviews, 게이트가 없을 때만 넣음)를 돌린다 */
export async function ensureReviewGates(): Promise<void> {
  const email = uniqueEmail('e2e-gate')
  await createUser(email, '게이트관리자')
  await grantAdmin(email)
  apiScript('seed:reviews')
}

export async function grantRole(
  email: string,
  role: 'sales' | 'delivery' | 'common_dev',
  division: string,
): Promise<void> {
  await apiHelper('grant', email, role, division)
}

export async function grantArchitect(
  email: string,
  area: 'AA' | 'TA' | 'DA',
  division: string,
): Promise<void> {
  await apiHelper('grant', email, 'architect', area, division)
}

/**
 * 준비 단계용 로그인 — 로그인 화면을 거치지 않고 화면이 쓰는 인증 API(코드 요청 → 받은 문자 코드로 확인)를
 * 같은 브라우저 컨텍스트에서 불러 세션 쿠키를 받고 첫 화면(/)을 연다. 로그인 화면 자체는 auth·a11y spec이 화면으로 검증한다.
 */
export async function login(page: Page, email: string, phone: string): Promise<void> {
  await expectStatus(await page.request.post('/api/v1/auth/login/code', { data: { email } }), 202)
  const code = await lastSmsCode(phone)
  await expectStatus(await page.request.post('/api/v1/auth/login/verify', { data: { email, code } }), 200)
  await page.goto('/')
  await releaseCodes()
}

async function releaseCodes(): Promise<void> {
  await apiHelper('resetCodes', 'e2e-', 'consumed')
}

export async function lastSmsCode(phone: string): Promise<string> {
  const out = String(await apiHelper('lastSms', phone))
  const code = /인증 코드 (\d{6})/.exec(out)?.[1]
  if (!code) throw new Error(`문자에서 코드를 찾지 못함: ${out}`)
  return code
}

/** axe 검사 전 애니메이션이 가라앉기를 기다리는 최대 시간 */
const A11Y_SETTLE_MS = 8_000

export async function expectNoA11yViolations(page: Page): Promise<void> {
  // 진입 애니메이션(흐리게 시작하는 fade-in)이 끝난 화면을 검사한다. 부르는 순간 돌던 애니메이션만 기다리면, 그 뒤에
  // 그려진 구역(늦게 온 데이터)이 흐린 채로 잡혀 대비 위반이 된다 — 두 프레임 동안 새 애니메이션이 없을 때까지 기다린다
  // 끝나지 않는 애니메이션(늦게 온 데이터로 계속 새로 걸리는 것 등)이 있어도 시험 시간을 다 쓰지 않게, 전체 기다림은 상한을 둔다
  await page.evaluate(async (budgetMs) => {
    const deadline = Date.now() + budgetMs
    const left = () => Math.max(0, deadline - Date.now())
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    const running = () =>
      document
        .getAnimations()
        .filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity)
    for (let round = 0; round < 20 && left() > 0; round++) {
      if (running().length === 0) {
        await frame()
        await frame()
        if (running().length === 0) return
        continue
      }
      await Promise.race([
        Promise.all(running().map((a) => a.finished.catch(() => undefined))),
        new Promise((resolve) => setTimeout(resolve, left())),
      ])
    }
  }, A11Y_SETTLE_MS)
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(
    result.violations.map(
      (v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} ${n.html.slice(0, 120)}`).join(', ')}`,
    ),
  ).toEqual([])
}

export async function pick(page: Page, label: string, option: string): Promise<void> {
  await page.getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: option }).click()
}

export async function signup(
  page: Page,
  email: string,
  name = '김수행',
  phone = uniquePhone(),
): Promise<void> {
  await page.goto('/signup')
  await page.getByLabel('회사 이메일').fill(email)
  await page.getByRole('button', { name: '인증 요청' }).click()
  await page.getByLabel('이메일 인증 코드').waitFor()
  await page.getByLabel('이메일 인증 코드').fill(await lastMailCode(email))
  await expect(page.getByRole('img', { name: '이메일 인증 완료' })).toBeVisible()
  await expect(page.getByLabel('이메일 인증 코드')).toBeHidden()
  await page.getByLabel('휴대폰 번호').fill(phone)
  await page.getByRole('button', { name: '인증번호 발송' }).click()
  await page.getByLabel('문자 인증 코드').waitFor()
  await page.getByLabel('문자 인증 코드').fill(await lastSmsCode(phone))
  await expect(page.getByRole('img', { name: '휴대폰 인증 완료' })).toBeVisible()
  await page.getByLabel('이름').fill(name)
  await pick(page, '소속 담당', '금융담당')
  await pick(page, '소속 팀', '금융DX1팀')
  await page.getByLabel('직무 (선택)').fill('수행 PM')
  await page.getByRole('button', { name: '가입하기' }).click()
  // 가입 완료 표시 뒤 첫 화면(/)으로 옮겨 간다. 부하가 크면 이 이동이 기본 기대 시간(5초)을 넘으니 이동부터 기다린다
  await page.waitForURL((url) => url.pathname === '/')
  await expect(page.getByRole('heading', { name: `${name}님, 환영합니다` })).toBeVisible()
  await releaseCodes()
}

export type E2eUser = { email: string; phone: string }

export async function openAs(
  browser: Browser,
  user: E2eUser,
  scheme: 'light' | 'dark' = 'light',
): Promise<Page> {
  const page = await (await browser.newContext({ colorScheme: scheme })).newPage()
  await login(page, user.email, user.phone)
  return page
}

export async function expectStatus(
  response: { status(): number; text(): Promise<string> },
  status: number,
): Promise<void> {
  expect(response.status(), await response.text()).toBe(status)
}

/** 이름으로 공유 기술을 찾는다(기술 목록이 한 페이지를 넘는다) */
export async function findTechnology(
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

/** 리뷰어 이름으로 후보 id를 찾아 검토 요청하고 리뷰어가 승인한다 */
export async function approveVersion(
  area: 'principles' | 'baselines' | 'adrs',
  code: string,
  versionNo: number,
  author: Page,
  reviewer: Page,
  reviewerName: string,
): Promise<void> {
  const candidates = (await (
    await author.request.get(`/api/v1/${area}/${code}/versions/${versionNo}/reviewer-candidates`)
  ).json()) as { userId: string; name: string }[]
  await expectStatus(
    await author.request.post(`/api/v1/${area}/${code}/versions/${versionNo}/review-request`, {
      data: { reviewerIds: [candidates.find((c) => c.name === reviewerName)?.userId] },
    }),
    201,
  )
  await expectStatus(
    await reviewer.request.post(`/api/v1/${area}/${code}/versions/${versionNo}/decisions`, {
      data: { decision: 'approve', acknowledgeUnresolved: true },
    }),
    200,
  )
}

/** 대안 두 개 중 첫째로 결정한 금융·TA 승인 ADR을 API로 만든다 */
export async function approvedAdr(
  author: Page,
  reviewer: Page,
  reviewerName: string,
  title: string,
): Promise<string> {
  const scope = { kind: 'divisions', codes: ['FIN'] }
  const created = await author.request.post('/api/v1/adrs', { data: { title, area: 'TA', scope } })
  await expectStatus(created, 201)
  const { code } = (await created.json()) as { code: string }
  const v = (await (await author.request.get(`/api/v1/adrs/${code}/versions/1`)).json()) as { etag: string }
  await expectStatus(
    await author.request.patch(`/api/v1/adrs/${code}/versions/1`, {
      headers: { 'If-Match': v.etag },
      data: {
        title,
        scope,
        context: '정산 배치 서버 OS를 정해야 한다.',
        drivers: [],
        options: [{ name: '기존 OS 유지' }, { name: '새 OS로 이전' }],
        decision: { optionKey: 'index:0', rationale: '이전 비용이 크다.' },
        consequences: { positive: [], negative: [], risks: [] },
        technologyIds: [],
        systemIds: [],
        grounds: [],
        supersedes: [],
      },
    }),
    200,
  )
  await approveVersion('adrs', code, 1, author, reviewer, reviewerName)
  return code
}

/** 금지 기술 하나가 든 금융·TA 승인 기준선(근거 원칙 포함)을 API로 만든다 */
export async function prohibitingBaseline(
  author: Page,
  reviewer: Page,
  reviewerName: string,
  tech: string,
  label: string,
): Promise<string> {
  const tag = Date.now().toString(36)
  const prn = await author.request.post('/api/v1/principles', {
    data: {
      area: 'TA',
      name: `${label} 근거 원칙 ${tag}`,
      scope: { kind: 'divisions', codes: ['FIN'] },
      statement: '검증된 기술을 쓴다.',
      problem: '해결하는 문제',
      benefits: ['기대 효과'],
      dos: ['이렇게 한다'],
      checks: ['지켰는가?'],
      impacts: { organization: '조직 영향', technology: '', cost: '' },
    },
  })
  await expectStatus(prn, 201)
  const prnCode = ((await prn.json()) as { code: string }).code
  await approveVersion('principles', prnCode, 1, author, reviewer, reviewerName)

  const created = await author.request.post('/api/v1/baselines', {
    data: { area: 'TA', name: `${label} 기준선 ${tag}`, scope: { kind: 'divisions', codes: ['FIN'] } },
  })
  await expectStatus(created, 201)
  const { code } = (await created.json()) as { code: string }
  const found = await findTechnology(author, tech)
  const v = (await (await author.request.get(`/api/v1/baselines/${code}/versions/1`)).json()) as {
    etag: string
    name: string
  }
  await expectStatus(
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
  await approveVersion('baselines', code, 1, author, reviewer, reviewerName)
  return code
}
