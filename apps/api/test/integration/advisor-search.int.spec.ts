import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { AdvisorTools } from '../../src/modules/advisor/application/advisor-tools.js'
import type { ToolContext } from '../../src/modules/advisor/application/tools/tool-kit.js'
import { QUESTIONS } from '../fixtures/advisor/search-corpus.js'
import { createTestApp, type TestApp } from '../support/app.js'
import { subjectOf } from '../support/artifacts.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { insertApproved, insertCorpus } from '../support/search-corpus.js'
import { createUser, type TestUser } from '../support/session.js'

interface Item {
  citation: string
  title: string
  matchedIn?: string[]
}

const TOP = 5

describe('AI 근거 검색 (070)', () => {
  let t: TestApp
  let architect: TestUser
  let citations: Map<string, string>

  const search = async (user: TestUser, input: Record<string, unknown>, blocked: string[] = []) => {
    const ctx: ToolContext = {
      actor: await subjectOf(t, user.id),
      phase: 'research',
      target: { projectId: null, projectKey: null, projectSystemIds: [], divisionCode: 'FIN' },
      gate: { blocked: (codes) => codes.some((c) => blocked.includes(c)) },
    }
    const tool = t.app
      .get(AdvisorTools, { strict: false })
      .research(ctx, () => Promise.resolve())
      .find((x) => x.name === 'search_artifacts')
    if (!tool) throw new Error('search_artifacts 없음')
    return ((await tool.execute(input)) as { items: Item[] }).items
  }

  beforeAll(async () => {
    t = await createTestApp()
    await resetDatabase()
    architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    citations = await insertCorpus(architect.id)
  })
  afterAll(() => t.close())

  const found = async (user: TestUser, query: string) =>
    (await search(user, { query })).map((i) => i.citation)
  const cite = (key: string) => citations.get(key) ?? key

  describe('질문·정답 묶음 (FR-011)', () => {
    it('정답 80% 이상이 상위 5개에 들고, 전에 들던 정답은 빠지지 않는다 (SC-001, SC-002, SC-004)', async () => {
      const ranks = new Map<string, number | null>()
      for (const { query, answer } of QUESTIONS) {
        const started = Date.now()
        const rank = (await found(architect, query)).indexOf(cite(answer)) + 1
        expect(Date.now() - started, query).toBeLessThan(1000)
        ranks.set(query, rank || null)
      }
      const inTop = (rank: number | null | undefined) => rank !== null && rank !== undefined && rank <= TOP
      const now = QUESTIONS.filter((q) => inTop(ranks.get(q.query)))
      const before = QUESTIONS.filter((q) => inTop(q.before))
      expect(QUESTIONS.length).toBeGreaterThanOrEqual(20)
      expect(now.length / QUESTIONS.length, JSON.stringify([...ranks])).toBeGreaterThanOrEqual(0.8)
      expect(now.length).toBeGreaterThan(before.length)
      expect(before.filter((q) => !now.includes(q)).map((q) => q.query)).toEqual([])
    })
  })

  describe('관련도 순위 (US1)', () => {
    it('부문이 같으면 많은 낱말이 맞은 문서가 최근 문서보다 앞이고, 몇 번을 물어도 순서가 같다', async () => {
      const first = await found(architect, '카드 정산 배치 서버')
      expect(first[0]).toBe(cite('os'))
      expect(await found(architect, '카드 정산 배치 서버')).toEqual(first)
    })
    it('범위 우선순위가 관련도보다 먼저다 (FR-002)', async () => {
      const items = await found(architect, '개인정보 로그')
      expect(items.indexOf(cite('noise-2-0'))).toBeLessThan(items.indexOf(cite('log-pii')))
    })
    it('초안 글로는 찾지 않고 승인본 제목을 낸다', async () => {
      const { id } = await insertApproved(architect.id, {
        code: 'ADR-9001',
        type: 'ADR',
        division: 'FIN',
        title: '파일 전송은 관리형으로',
        text: '',
        body: {},
      })
      await ownerDb().artifact.update({
        where: { id },
        data: {
          latestVersionNo: 2,
          searchTitle: '파일 전송은 무궁화로',
          searchText: '무궁화',
          versions: {
            create: {
              versionNo: 2,
              status: 'draft',
              title: '파일 전송은 무궁화로',
              summary: '',
              body: {},
              bodySchema: 'test',
              createdBy: architect.id,
            },
          },
        },
      })
      expect(await found(architect, '무궁화')).toEqual([])
      expect(await search(architect, { query: '관리형' })).toMatchObject([
        { citation: 'ADR-9001@v1', title: '파일 전송은 관리형으로' },
      ])
    })
    it('%와 _는 글자 그대로 찾는다', async () => {
      expect(await found(architect, '%% __')).toEqual([])
    })
    it('빈 검색어는 최근 문서를 낸다', async () => {
      const items = await search(architect, { query: ' ', types: ['ADR'], limit: 3 })
      expect(items).toHaveLength(3)
      expect(items.some((i) => 'matchedIn' in i)).toBe(false)
    })
    it('종류를 고르면 그 종류만 찾는다', async () => {
      const items = await search(architect, { query: '카드', types: ['REV'] })
      expect(items.map((i) => i.citation)).toEqual([cite('rev-card')])
    })
  })

  describe('리뷰·평가 내용 (US2)', () => {
    it('본문을 볼 수 있으면 맞은 항목 번호를 받고, 맞은 글은 받지 않는다 (FR-005, FR-007)', async () => {
      const [finding] = await search(architect, { query: '고갈' })
      expect(finding).toMatchObject({ citation: cite('rev-loan'), matchedIn: ['F-1'] })
      expect(JSON.stringify(finding)).not.toContain('고갈')
      expect(await search(architect, { query: '마감과' })).toMatchObject([
        { citation: cite('rev-loan'), matchedIn: ['C-1'] },
      ])
      expect(await search(architect, { query: '훈련' })).toMatchObject([
        { citation: cite('cmp-ib'), matchedIn: ['K-2'] },
      ])
    })
    it('자가 점검 의견으로는 찾지 않는다', async () => {
      expect(await found(architect, '방화벽')).toEqual([])
    })
    it('영업은 내용에만 맞은 리뷰·평가를 받지 않고, 이름으로 찾은 결과에도 내용이 맞았다는 표시가 없다 (FR-006, SC-003)', async () => {
      const sales = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
      for (const query of [
        '커넥션 풀 고갈',
        '접근성 대체 텍스트',
        '마감과 겹친다',
        '훈련 기록이',
        '패치 분기',
      ])
        expect(await found(sales, query), query).toEqual([])
      const byName = await search(sales, { query: '여신관리시스템 고갈 마감과', types: ['REV', 'CMP'] })
      expect(byName.map((i) => i.citation)).toEqual([cite('rev-loan')])
      expect(byName[0]).not.toHaveProperty('matchedIn')
      expect(JSON.stringify(byName)).not.toContain('score')
    })
    it('다른 부문 사용자와 전송이 막힌 부문은 결과가 없다 (FR-009)', async () => {
      const other = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })
      expect(await found(other, '고갈 훈련 아웃박스')).toEqual([])
      expect(await search(architect, { query: '고갈 훈련 아웃박스' }, ['FIN'])).toEqual([])
    })
  })

  describe('별칭 (US3)', () => {
    it('이름과 별칭 어느 쪽으로 물어도 같은 문서를 찾는다', async () => {
      const byName = await found(architect, 'Kubernetes')
      expect(byName).toEqual([cite('container')])
      expect(await found(architect, 'k8s')).toEqual(byName)
      expect(await found(architect, '쿠버네티스 K8s')).toEqual(byName)
    })
    it('시스템 별칭으로 리뷰와 평가를 찾는다', async () => {
      expect(await found(architect, 'IB')).toEqual([cite('cmp-ib')])
      expect(await found(architect, 'LMS')).toEqual([cite('rev-loan')])
    })
    it('사용 중지한 기술의 별칭은 쓰지 않는다', async () => {
      const db = ownerDb()
      await db.technology.update({ where: { normalizedName: 'redis' }, data: { active: false } })
      expect(await found(architect, '레디스')).toEqual([])
      await db.technology.update({ where: { normalizedName: 'redis' }, data: { active: true } })
      expect(await found(architect, '레디스')).toEqual([cite('session')])
    })
  })
})
