import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { expect, type Page, test } from '@playwright/test'
import { createUser, expectNoA11yViolations, grantAdmin, login, uniqueEmail } from './support'

const actionable = {
  problem: '문제',
  benefits: ['효과'],
  dos: ['한다'],
  donts: [],
  checks: ['확인?'],
  exceptions: { conditions: '', process: '' },
  impacts: { organization: '', technology: '기술', cost: '' },
}

async function post<T>(page: Page, path: string, data: unknown): Promise<T> {
  const res = await page.request.post(`/api/v1${path}`, {
    data,
    headers: { Origin: new URL(page.url()).origin },
  })
  expect(res.ok(), `${path} ${res.status()} ${await res.text()}`).toBe(true)
  return (await res.json()) as T
}

test.describe('프로젝트 제안서 목차 (072)', () => {
  test.describe.configure({ timeout: 90_000 })

  test('AI 초안을 적용하고, 빠진 원칙을 넣고, 조견표를 내려받는다', async ({ browser }, info) => {
    const email = uniqueEmail('e2e-outline')
    const phone = await createUser(email, '목차관리')
    await grantAdmin(email)
    const page = await (await browser.newContext({ acceptDownloads: true })).newPage()
    await login(page, email, phone)

    const code = `OUT${randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()}`
    const client = await post<{ id: string }>(page, '/clients', { divisionCode: 'FIN', name: `고객 ${code}` })
    const project = await post<{ id: string }>(page, '/projects', {
      divisionCode: 'FIN',
      code,
      name: `목차 프로젝트 ${code}`,
      clientId: client.id,
    })
    for (const name of ['[REQ-1] 단계별 전환', '[REQ-2] 무중단 운영', '[REQ-3] 접근 통제'])
      await post(page, '/principles', {
        area: 'TA',
        name,
        scope: { kind: 'clients', ids: [client.id] },
        statement: '일정에 맞춘다',
        projectCode: `FIN/${code}`,
        ...actionable,
      })

    // 왼쪽 메뉴 → 목록의 "제안서가 없는 프로젝트" → 작성
    await page.goto('/')
    await page.getByRole('link', { name: '제안서', exact: true }).first().click()
    await page.waitForURL(/\/proposals$/)
    await page.getByLabel('프로젝트·고객사 찾기').fill(code)
    await page.getByRole('link', { name: `목차 프로젝트 ${code} 제안서 시작` }).click()
    await page.waitForURL(new RegExp(`/proposals/${project.id}$`))
    await expect(page.getByRole('heading', { name: 'RFP를 읽고 제안서 목차부터 잡습니다' })).toBeVisible()
    await page.waitForTimeout(1500)
    await expectNoA11yViolations(page)

    await page.screenshot({ path: info.outputPath('start.png') })
    await page.getByRole('button', { name: 'AI로 목차 만들기' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('지시(선택)').fill('전환 안정성을 강조')
    await dialog.getByRole('button', { name: '만들기' }).click()
    await expect(page.getByRole('heading', { name: 'AI 목차 초안' })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('아직 안 들어간 원칙 1개')).toBeVisible()
    await expectNoA11yViolations(page)
    await page.screenshot({ path: info.outputPath('draft.png'), fullPage: true })
    await page.getByRole('button', { name: '적용' }).click()

    await page.getByRole('button', { name: /^2\.1\.1\s*요구사항 대응/ }).click()
    const editor = page.getByRole('region', { name: '2.1.1 고치기' })
    await editor.getByLabel('제목').fill('요구사항별 대응 방안')
    await page.getByRole('button', { name: /고른 항목에 넣기/ }).click()
    await expect(page.getByText('모든 원칙이 목차에 들어갔습니다.')).toBeVisible()
    await expectNoA11yViolations(page)
    await page.screenshot({ path: info.outputPath('editor.png'), fullPage: true })
    await editor.getByRole('button', { name: '닫기' }).click()

    // 내용: 끝 항목 둘(1, 2.1.1)에 캐치프레이즈와 장표를 쓰고, 많은 쪽은 (1/2)·(2/2)로 나뉜다
    await page.getByRole('button', { name: 'AI로 내용 쓰기' }).click()
    await page.getByRole('dialog').getByRole('button', { name: '2개 항목 쓰기' }).click()
    await expect(page.getByText('내용 2/2개 항목')).toBeVisible({ timeout: 15_000 })
    await page.getByLabel(/장표 펼쳐 보기/).check()
    await expect(page.getByText('(1/2)')).toBeVisible()
    await expect(page.getByText('(2/2)')).toBeVisible()
    await page.waitForTimeout(800)
    await expectNoA11yViolations(page)
    await page.screenshot({ path: info.outputPath('pages.png'), fullPage: true })

    // 장표를 발표하듯 넘겨 본다
    await page.getByRole('button', { name: '장표 넘겨 보기' }).click()
    const deck = page.getByRole('dialog')
    await expect(deck.getByText('제안 개요 (1/2)')).toBeVisible()
    await page.keyboard.press('ArrowRight')
    await expect(deck.getByText('제안 개요 (2/2)')).toBeVisible()
    await page.waitForTimeout(700)
    await expectNoA11yViolations(page)
    await page.screenshot({ path: info.outputPath('deck.png') })
    await deck.getByRole('button', { name: '닫기' }).click()

    await page.getByRole('button', { name: /^2\.1\.1/ }).click()
    const content = editor.getByRole('region', { name: '제안서 내용' })
    await content.getByLabel('캐치프레이즈').fill('멈추지 않고 옮깁니다')
    await content.getByRole('button', { name: '나누기' }).click()
    await expect(content.getByText('요구사항별 대응 방안 (2/2)')).toBeVisible()
    await expectNoA11yViolations(page)
    await content.scrollIntoViewIfNeeded()
    await page.screenshot({ path: info.outputPath('content.png') })
    await editor.getByRole('button', { name: '닫기' }).click()
    await expect(page.getByText('멈추지 않고 옮깁니다').first()).toBeVisible()

    // 다시 쓰면 앞 내용으로 되돌릴 수 있다
    await page.getByRole('button', { name: /^2\.1\.1/ }).click()
    await content.getByRole('button', { name: 'AI로 다시 쓰기' }).click()
    await content.getByRole('button', { name: 'AI가 쓰기 전으로' }).click({ timeout: 15_000 })
    await expect(content.getByLabel('캐치프레이즈')).toHaveValue('멈추지 않고 옮깁니다')
    await editor.getByRole('button', { name: '닫기' }).click()

    // 자동 저장을 기다리지 않아도 저장된 내용으로 내려받는다
    const downloading = page.waitForEvent('download')
    await page.getByRole('button', { name: '내보내기' }).click()
    await page.getByRole('menuitem', { name: '조견표 엑셀' }).click()
    const file = await downloading
    expect(file.suggestedFilename()).toBe(`${code}_제안서_조견표.xlsx`)
    expect((await readFile(await file.path())).subarray(0, 2).toString()).toBe('PK')

    await page.reload()
    await expect(page.getByRole('button', { name: /요구사항별 대응 방안/ })).toBeVisible()
    await expect(page.getByText('모든 원칙이 목차에 들어갔습니다.')).toBeVisible()
    await expect(page.getByText('멈추지 않고 옮깁니다').first()).toBeVisible()

    // 목록과 프로젝트 상세에 진행이 보인다
    await page.getByRole('link', { name: '제안서', exact: true }).first().click()
    await page.waitForURL(/\/proposals$/)
    await expect(page.getByRole('link', { name: `목차 프로젝트 ${code}` })).toBeVisible()
    await expect(page.getByText('장표 4장').first()).toBeVisible()
    await page.waitForTimeout(900)
    await expectNoA11yViolations(page)
    await page.screenshot({ path: info.outputPath('shelf.png') })
    await page.goto(`/projects/${project.id}`)
    await expect(page.getByText('내용 2/2개 항목 · 원칙 3/3개 배치')).toBeVisible()
    await page.getByRole('link', { name: '제안서 열기' }).click()
    await page.waitForURL(/\/proposals\//)
    await expect(page.getByRole('button', { name: '장표 넘겨 보기' })).toBeVisible()
    await page.waitForTimeout(900)
    await page.screenshot({ path: info.outputPath('board.png') })
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({ path: info.outputPath('mobile.png'), fullPage: true })
  })
})
