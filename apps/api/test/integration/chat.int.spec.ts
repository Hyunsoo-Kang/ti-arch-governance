import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { JUDGE, type Judge, type JudgeAnswer } from '../../src/modules/advisor/application/judge.js'
import { InlineRunner } from '../../src/modules/advisor/infrastructure/inline-runner.js'
import { ScriptedModel } from '../../src/modules/advisor/infrastructure/scripted-model.js'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { governanceData } from '../support/governance-data.js'
import { createUser, type TestUser } from '../support/session.js'

type Citation = { ref?: string; verdict: string; removedReason?: string }
type Block = {
  kind: string
  text: string
  citations: Citation[]
  opinion: boolean
  grounded: boolean
  technologyVerdicts: { name: string; verdict: string; item: string | null }[]
}
type Turn = {
  id: string
  conversationId: string
  seq: number
  status: string
  failure: string | null
  question: string
  redactions: Record<string, number>
  context: { kind: string; ref: string; draft: boolean; transferBlocked: boolean; title: string }[]
  steps: { seq: number; tool: string; status: string; citations: string[] }[]
  answer: {
    blocks: (Block & { support?: { probability: number; level: string; model: string } })[]
    stats: { total: number; verified: number; removed: number }
    support?: { judged: number; weak: number; check: number }
  } | null
  technologyFacts: { name: string; verdict: string; item: string | null }[]
  verifiedRate: number | null
  limitReached: boolean
  feedback: string | null
}
type Event = { event: string; data: Record<string, unknown> }

/** SSE 본문 → 이벤트 목록 */
function parseSse(text: string): Event[] {
  return text
    .split('\n\n')
    .map((chunk) => chunk.split('\n').filter((l) => !l.startsWith(':')))
    .filter((lines) => lines.length > 0 && lines.some((l) => l.startsWith('data:')))
    .map((lines) => ({
      event:
        lines
          .find((l) => l.startsWith('event:'))
          ?.slice(6)
          .trim() ?? 'message',
      data: JSON.parse(
        lines
          .find((l) => l.startsWith('data:'))
          ?.slice(5)
          .trim() ?? '{}',
      ) as Record<string, unknown>,
    }))
}

describe('모든 화면의 AI 채팅 (008)', () => {
  let t: TestApp
  let scripted: ScriptedModel
  let runner: InlineRunner
  let admin: TestUser
  let finTA: TestUser
  let finTA2: TestUser
  let delivery: TestUser
  let sales: TestUser
  let auditor: TestUser
  let adr: string
  let draftAdr: string
  let review: string
  let systemId: string

  const call = (method: 'get' | 'post' | 'put' | 'patch', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)

  /** 질문을 보내고 흐름이 끝날 때까지 받는다 */
  const ask = async (user: TestUser, body: Record<string, unknown>, status = 200) => {
    const res = await call('post', '/chat/turns', user)
      .send(body)
      .buffer(true)
      .parse((r, done) => {
        let text = ''
        r.setEncoding('utf8')
        r.on('data', (chunk: string) => (text += chunk))
        r.on('end', () => done(null, text))
      })
      .expect(status)
    // 거절된 질문은 실행이 없다. 다른 진행 중 질문을 기다리지 않게 성공일 때만 기다린다
    if (status === 200) await runner.settle()
    if (status !== 200)
      return {
        events: [] as Event[],
        turn: null,
        body: JSON.parse(res.body as string) as Record<string, unknown>,
      }
    const events = parseSse(res.body as string)
    const answer = events.find((e) => e.event === 'answer')?.data['turn'] as Turn | undefined
    return { events, turn: answer ?? null, body: {} }
  }
  const lastInput = () => scripted.chatCalls.at(-1)?.messages ?? []
  const lastQuestion = () => lastInput().at(-1)?.text ?? ''

  beforeAll(async () => {
    t = await createTestApp({ AI_PROVIDER: 'scripted', OBJECT_STORAGE: 'local' })
    scripted = t.app.get(ScriptedModel)
    runner = t.app.get(InlineRunner)
    await resetDatabase()
    const leaf = (
      await ownerDb().taxonomyTerm.findFirstOrThrow({
        where: { scheme: 'tech_category', active: true, parentId: { not: null } },
        orderBy: { code: 'asc' },
      })
    ).id
    admin = await createUser({ name: '관리자', grants: [{ role: 'admin' }] })
    finTA = await createUser({ name: 'TA1', grants: [{ role: 'architect', division: 'FIN', area: 'TA' }] })
    finTA2 = await createUser({ name: 'TA2', grants: [{ role: 'architect', division: 'FIN', area: 'TA' }] })
    delivery = await createUser({ name: '수행', grants: [{ role: 'delivery', division: 'FIN' }] })
    sales = await createUser({ name: '영업', grants: [{ role: 'sales', division: 'FIN' }] })
    auditor = await createUser({ name: '감사', grants: [{ role: 'auditor' }] })
    const data = governanceData(t, { admin, ta: finTA, ta2: finTA2, delivery }, leaf)
    const centos = await data.technology('CentOS')
    const rocky = await data.technology('Rocky Linux')
    const prn = await data.principle()
    await data.baseline(prn, [
      [centos, 'prohibited'],
      [rocky, 'standard'],
    ])
    systemId = (
      (await call('post', '/systems', admin).send({ name: '정산 시스템', divisionCode: 'FIN' }).expect(201))
        .body as { id: string }
    ).id
    adr = await data.adr(systemId, '정산 배치 OS 결정')
    draftAdr = await data.adr(systemId, '작성 중인 배치 결정', false)
    review = await data.review(systemId, prn, '체크리스트 응답 비밀 메모')
  })
  afterAll(() => t.close())
  beforeEach(async () => {
    await ownerDb().aiDivisionPolicy.deleteMany()
    await ownerDb().aiSettings.upsert({
      where: { id: 1 },
      update: {
        enabled: true,
        chatDailyLimit: 50,
        dailyLimit: 20,
        fallbackProvider: null,
        fallbackModel: null,
      },
      create: { id: 1 },
    })
  })

  describe('US1 질문하고 흘러나오는 답', () => {
    it('SSE는 turn → step·delta → answer 순서이고, 답·단계·기준선 판정이 저장된다', async () => {
      const { events, turn } = await ask(finTA, {
        question: '정산 배치 서버에 CentOS 써도 돼? 담당 010-1234-5678',
      })
      const names = events.map((e) => e.event)
      expect(names[0]).toBe('turn')
      expect(names.at(-1)).toBe('answer')
      expect(names).toContain('step')
      expect(names).toContain('delta')
      expect(names.indexOf('delta')).toBeGreaterThan(names.indexOf('step'))
      expect(events[0]?.data['redactions']).toMatchObject({ phone: 1 })
      // 모델에는 가린 질문만 간다
      expect(lastQuestion()).not.toContain('010-1234-5678')

      expect(turn?.status).toBe('completed')
      expect(turn?.question).toContain('010-1234-5678')
      expect(turn?.steps.map((s) => s.tool)).toEqual(['search_artifacts', 'check_technologies'])
      expect(turn?.technologyFacts).toContainEqual(
        expect.objectContaining({ name: 'CentOS', verdict: 'forbidden' }),
      )
      const blocks = turn?.answer?.blocks ?? []
      expect(blocks.some((b) => b.technologyVerdicts.some((v) => v.name === 'CentOS'))).toBe(true)
      expect(turn?.answer?.stats.removed).toBe(0)
      expect(turn?.verifiedRate).toBe(1)
      expect(blocks.find((b) => b.opinion)?.grounded).toBe(true)

      const polled = (await call('get', `/chat/turns/${turn?.id}`, finTA).expect(200)).body as Turn
      expect(polled.status).toBe('completed')
      await call('get', `/chat/turns/${turn?.id}`, finTA2).expect(404)
      const audited = (await call('get', `/chat/turns/${turn?.id}`, auditor).expect(200)).body as Turn
      expect(audited.question).not.toContain('010-1234-5678')

      const log = await ownerDb().auditEntry.findFirstOrThrow({
        where: { action: 'chat.answered', targetId: turn?.id },
      })
      const after = JSON.stringify(log.after)
      expect(after).not.toContain('CentOS 써도')
      expect(after).not.toContain('010-1234-5678')
      expect(log.after).toMatchObject({ toolCalls: 2, citations: { removed: 0 } })
    })

    it('입력 검사, 남의 대화, AI 끔(지난 대화는 읽기 가능)', async () => {
      await ask(finTA, { question: '   ' }, 400)
      await ask(finTA, { question: 'x'.repeat(4001) }, 400)
      await ask(finTA, { question: '맥락 넷', context: Array(4).fill({ kind: 'artifact', ref: adr }) }, 400)
      const { turn } = await ask(finTA, { question: '첫 질문' })
      await ask(delivery, { conversationId: turn?.conversationId, question: '남의 대화' }, 404)
      await ownerDb().aiSettings.update({ where: { id: 1 }, data: { enabled: false } })
      await ask(finTA, { question: '꺼짐' }, 503)
      await call('get', `/chat/conversations/${turn?.conversationId}`, finTA).expect(200)
    })

    it('멈춤: 진행 중 멈추면 stopped로 남고 그 뒤 글은 저장하지 않는다. 같은 대화 동시 질문은 409', async () => {
      const first = await ask(finTA2, { question: '대화 시작' })
      const conversationId = first.turn?.conversationId
      scripted.nextChat({
        steps: [],
        answer: '가나다라마바사아자차카타파하'.repeat(20),
        chunk: 4,
        delayMs: 60,
      })
      const pending = ask(finTA2, { conversationId, question: '천천히 길게 답해 줘' })
      let turnId: string | undefined
      for (let i = 0; i < 50 && !turnId; i++) {
        await new Promise((r) => setTimeout(r, 40))
        const c = (await call('get', `/chat/conversations/${conversationId}`, finTA2).expect(200)).body as {
          turns: Turn[]
        }
        turnId = c.turns.find((x) => x.status === 'streaming')?.id
      }
      expect(turnId).toBeDefined()
      await ask(finTA2, { conversationId, question: '끼어들기' }, 409)
      await call('post', `/chat/turns/${turnId}/stop`, finTA).expect(404)
      await call('post', `/chat/turns/${turnId}/stop`, finTA2).expect(204)
      const { turn } = await pending
      expect(turn?.status).toBe('stopped')
      const saved = await ownerDb().aiChatTurn.findUniqueOrThrow({ where: { id: turnId } })
      expect(saved.answerText.length).toBeLessThan(280)
      expect(await ownerDb().auditEntry.count({ where: { action: 'chat.stopped', targetId: turnId } })).toBe(
        1,
      )
    })

    it('하루 채팅 한도는 권고 한도와 따로 센다. 넘으면 429와 초기화 시각', async () => {
      const used = await ownerDb().aiChatTurn.count({ where: { ownerId: delivery.id } })
      await ownerDb().aiSettings.update({ where: { id: 1 }, data: { chatDailyLimit: used + 1 } })
      await ask(delivery, { question: '한도 안' })
      const over = await ask(delivery, { question: '한도 밖' }, 429)
      expect((over.body as Record<string, unknown>)['resetsAt']).toMatch(/T15:00:00/)
      await call('post', '/advisor/requests', delivery)
        .send({ kind: 'advice', requirement: '권고는 따로', divisionCode: 'FIN' })
        .expect(202)
      await runner.settle()
      const list = (await call('get', '/chat/conversations', delivery).expect(200)).body as {
        usage: { todayUsed: number; dailyLimit: number }
      }
      expect(list.usage).toMatchObject({ todayUsed: used + 1, dailyLimit: used + 1 })
    })

    it('제공자: 글 전 실패는 대체 제공자로, 글 뒤 실패는 failed와 error 이벤트', async () => {
      await ownerDb().aiSettings.update({
        where: { id: 1 },
        data: { fallbackProvider: 'google', fallbackModel: 'gemini-test' },
      })
      const fallback = await ask(finTA, { question: '대체 #scenario:provider-down' })
      expect(fallback.turn?.status).toBe('completed')
      const row = await ownerDb().aiChatTurn.findUniqueOrThrow({ where: { id: fallback.turn?.id } })
      expect(row).toMatchObject({ fallbackUsed: true, provider: 'google' })

      const broken = await ask(finTA, { question: '실패 #scenario:provider-down-after-text' })
      expect(broken.events.at(-1)?.event).toBe('error')
      const failed = await ownerDb().aiChatTurn.findFirstOrThrow({
        where: { questionText: { contains: 'provider-down-after-text' } },
      })
      expect(failed).toMatchObject({ status: 'failed', failure: 'provider_error' })
      expect(
        await ownerDb().auditEntry.count({ where: { action: 'chat.failed', targetId: failed.id } }),
      ).toBe(1)
    })

    it('90초 넘게 끝나지 않은 질문은 읽을 때 실패로 본다', async () => {
      const { turn } = await ask(sales, { question: '시간 초과 기준' })
      const conversationId = turn?.conversationId ?? ''
      const stale = await ownerDb().aiChatTurn.create({
        data: {
          conversationId,
          ownerId: sales.id,
          seq: 99,
          questionText: '멈춘 질문',
          promptVersion: 'c2',
          startedAt: new Date(Date.now() - 120_000),
        },
      })
      const read = (await call('get', `/chat/turns/${stale.id}`, sales).expect(200)).body as Turn
      expect(read).toMatchObject({ status: 'failed', failure: 'timeout' })
    })
  })

  describe('US2 인용 검증', () => {
    it('조회하지 않은·없는·형식이 틀린 인용은 지우고 그 블록은 근거 없음', async () => {
      const { turn } = await ask(finTA, { question: '근거 #scenario:ungrounded' })
      const blocks = turn?.answer?.blocks ?? []
      const removed = blocks.flatMap((b) => b.citations.filter((c) => c.verdict === 'removed'))
      expect(removed).toHaveLength(3)
      expect(removed.every((c) => c.ref === undefined)).toBe(true)
      expect(removed.map((c) => c.removedReason).sort()).toEqual([
        'malformed',
        'not_retrieved',
        'not_retrieved',
      ])
      expect(blocks.every((b) => !b.grounded)).toBe(true)
      expect(turn?.answer?.stats).toMatchObject({ total: 3, verified: 0, removed: 3 })
      expect(turn?.verifiedRate).toBe(0)
      const saved = await ownerDb().aiChatTurn.findUniqueOrThrow({ where: { id: turn?.id } })
      expect(saved.answerText).not.toContain('BSL-TA-9999')
    })
  })

  describe('011 인용 뒷받침(US1)', () => {
    it('검증된 인용 블록마다 뒷받침 확률을 붙이고, 낮으면 근거 약함으로 센다. 판정 실패는 답을 막지 않는다', async () => {
      const judge = t.app.get<Judge>(JUDGE)
      vi.spyOn(judge, 'available').mockReturnValue(true)
      const spy = vi.spyOn(judge, 'judge').mockImplementation((input) =>
        Promise.resolve({
          model: 'jev-test',
          inputTokens: 10,
          latencyMs: 3,
          answers: Object.fromEntries(
            Object.keys(input.questions).map((k): [string, JudgeAnswer] => [k, { type: 'noul', noul: 0.1 }]),
          ),
        }),
      )
      try {
        const { turn } = await ask(finTA, { question: '정산 배치 서버에 CentOS 써도 돼?' })
        const judged = (turn?.answer?.blocks ?? []).filter((b) => b.support)
        expect(judged.length).toBeGreaterThan(0)
        expect(judged[0]?.support).toMatchObject({ probability: 0.1, level: 'weak', model: 'jev-test' })
        expect(turn?.answer?.support).toMatchObject({ judged: judged.length, weak: judged.length })
        expect(turn?.verifiedRate).toBe(1)
        expect(await ownerDb().aiJudgment.count({ where: { targetId: turn?.id, feature: 'claims' } })).toBe(1)

        spy.mockResolvedValue(null)
        const failed = await ask(finTA, { question: '정산 배치 서버에 CentOS 써도 돼? 다시' })
        expect(failed.turn?.status).toBe('completed')
        expect((failed.turn?.answer?.blocks ?? []).some((b) => b.support)).toBe(false)
      } finally {
        vi.restoreAllMocks()
      }
    })
  })

  describe('US3 화면 맥락', () => {
    it('맥락 칩: 승인본·초안·권한 밖·전송 차단', async () => {
      const chip = (await call('get', `/chat/context?kind=artifact&ref=${adr}`, finTA).expect(200))
        .body as Turn['context'][number]
      expect(chip).toMatchObject({ ref: `${adr}@v1`, draft: false, transferBlocked: false })
      const draft = (await call('get', `/chat/context?kind=artifact&ref=${draftAdr}`, finTA).expect(200))
        .body as Turn['context'][number]
      expect(draft).toMatchObject({ draft: true })
      await call('get', '/chat/context?kind=artifact&ref=ADR-9999', finTA).expect(404)
      await call('get', `/chat/context?kind=system&ref=${systemId}`, finTA).expect(200)
      await ownerDb().aiDivisionPolicy.create({
        data: {
          divisionId: (await ownerDb().division.findUniqueOrThrow({ where: { code: 'FIN' } })).id,
          externalTransfer: false,
          updatedBy: admin.id,
        },
      })
      const blocked = (await call('get', `/chat/context?kind=artifact&ref=${adr}`, finTA).expect(200))
        .body as Turn['context'][number]
      expect(blocked.transferBlocked).toBe(true)
      const { turn } = await ask(finTA, {
        question: '이 ADR 요약',
        context: [{ kind: 'artifact', ref: adr }],
      })
      expect(lastQuestion()).not.toContain('<context')
      expect(turn?.context[0]).toMatchObject({ transferBlocked: true })
    })

    it('승인 맥락은 읽어 인용할 수 있고, 초안 맥락은 draft 블록으로만 들어가 인용은 지워진다', async () => {
      const approved = await ask(finTA, {
        question: '이 ADR 요약해 줘',
        context: [{ kind: 'artifact', ref: adr }],
      })
      expect(lastQuestion()).toContain(`<context kind="artifact" ref="${adr}@v1" draft="false">`)
      expect(approved.turn?.steps[0]).toMatchObject({ tool: 'get_artifact' })
      const cited = approved.turn?.answer?.blocks.flatMap((b) => b.citations) ?? []
      expect(cited).toContainEqual(expect.objectContaining({ ref: `${adr}@v1`, verdict: 'verified' }))

      scripted.nextChat({ steps: [], answer: `보고 있는 초안은 표준 OS를 고른다 ⟦${draftAdr}@v1⟧` })
      const draft = await ask(finTA, {
        question: '이 초안 괜찮아?',
        context: [{ kind: 'artifact', ref: draftAdr }],
      })
      expect(lastQuestion()).toContain(`ref="${draftAdr}@v1" draft="true"`)
      expect(draft.turn?.answer?.blocks[0]?.citations[0]).toMatchObject({ verdict: 'removed' })
    })

    it('보고 있는 AI 권고(047): 칩 제목에 단계, 권고를 읽어 그 확인된 인용을 쓸 수 있다. 남의 권고·형식 틀림은 404', async () => {
      const { id } = (
        await call('post', '/advisor/requests', finTA)
          .send({
            kind: 'advice',
            stage: 'presales',
            requirement: '정산 배치 OS 교체 미팅',
            divisionCode: 'FIN',
          })
          .expect(202)
      ).body as { id: string }
      await runner.settle()
      const chip = (await call('get', `/chat/context?kind=advice&ref=${id}`, finTA).expect(200))
        .body as Turn['context'][number]
      expect(chip).toMatchObject({ kind: 'advice', ref: id, status: 'presales', transferBlocked: false })
      expect(chip.title).toContain('사전영업 브리프')
      await call('get', `/chat/context?kind=advice&ref=${id}`, finTA2).expect(404)
      await call('get', '/chat/context?kind=advice&ref=not-a-uuid', finTA).expect(404)

      const detail = (await call('get', `/advisor/requests/${id}`, finTA).expect(200)).body as {
        advice: { sections: Record<string, { citations: { ref: string; verdict: string }[] }[]> }
      }
      const ref = Object.values(detail.advice.sections)
        .flat()
        .flatMap((c) => c.citations)
        .find((c) => c.verdict === 'verified')?.ref
      if (!ref) throw new Error('확인된 인용이 있는 권고가 필요함')
      scripted.nextChat({ steps: [], answer: `첫 질문은 현행 OS 지원 기간부터 묻는다 ⟦${ref}⟧` })
      const { turn } = await ask(finTA, {
        question: '질문 1번은 어떻게 물어?',
        context: [{ kind: 'advice', ref: id }],
      })
      expect(lastQuestion()).toContain(`<context kind="advice" ref="${id}" draft="false">`)
      expect(lastQuestion()).toContain('"stage":"presales"')
      expect(turn?.steps[0]).toMatchObject({ tool: 'get_advice' })
      const cited = turn?.answer?.blocks.flatMap((b) => b.citations) ?? []
      expect(cited).toContainEqual(expect.objectContaining({ ref, verdict: 'verified' }))
    })

    it('영업 사용자의 리뷰 맥락은 결과 수준만 보낸다', async () => {
      await ask(finTA, { question: '이 리뷰', context: [{ kind: 'artifact', ref: review }] })
      expect(lastQuestion()).toContain('체크리스트 응답 비밀 메모')
      // 영업은 리뷰 상세를 볼 수 없어 버전 없는 맥락은 없는 것과 같다. 버전을 알면 결과 요약으로 푼다
      await ask(sales, { question: '이 리뷰', context: [{ kind: 'artifact', ref: review }] }, 404)
      await ask(sales, { question: '이 리뷰', context: [{ kind: 'artifact', ref: `${review}@v1` }] })
      expect(lastQuestion()).toContain(`ref="${review}@v1"`)
      expect(lastQuestion()).not.toContain('체크리스트 응답 비밀 메모')
    })
  })

  describe('047 AI 예시 문장', () => {
    it('처음엔 비어 있고 뒤에서 한 번 만들어 둔 뒤 같은 묶음을 준다. 로그인 필요', async () => {
      await ownerDb().aiSamplePool.deleteMany()
      await t.http().get('/api/v1/advisor/samples').expect(401)
      const first = (await call('get', '/advisor/samples', finTA).expect(200)).body as Record<string, unknown>
      expect(first).toMatchObject({ chatGeneral: [], generatedAt: null })
      await runner.settle()
      const next = (await call('get', '/advisor/samples', sales).expect(200)).body as {
        chatGeneral: string[]
        rfpRequirement: string[]
        generatedAt: string | null
      }
      expect(next.chatGeneral.length).toBeGreaterThan(0)
      expect(next.rfpRequirement.length).toBeGreaterThan(0)
      expect(next.generatedAt).not.toBeNull()
    })
  })

  describe('US4 대화 이어 보기', () => {
    it('8번째 질문에는 최근 6개와 앞선 요약이 들어가고, 목록·보관·다시 열기', async () => {
      const user = await createUser({
        name: '이어묻기',
        grants: [{ role: 'architect', division: 'FIN', area: 'AA' }],
      })
      let conversationId: string | undefined
      for (let i = 1; i <= 8; i++) {
        const { turn } = await ask(user, {
          ...(conversationId ? { conversationId } : {}),
          question: `질문 ${i}`,
        })
        conversationId = turn?.conversationId
      }
      const input = lastInput()
      expect(input[0]?.text).toContain('<history_digest>')
      expect(input[0]?.text).toContain('1. 질문 1')
      expect(input.filter((m) => m.role === 'assistant')).toHaveLength(6)
      expect(input.at(-1)?.text).toContain('질문 8')

      const list = (await call('get', '/chat/conversations', user).expect(200)).body as {
        items: { id: string; title: string; turnCount: number }[]
      }
      expect(list.items[0]).toMatchObject({ id: conversationId, title: '질문 1', turnCount: 8 })
      const opened = (await call('get', `/chat/conversations/${conversationId}`, user).expect(200)).body as {
        turns: Turn[]
      }
      expect(opened.turns.map((x) => x.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
      await call('get', `/chat/conversations/${conversationId}`, finTA).expect(404)
      await call('get', `/chat/conversations/${conversationId}`, auditor).expect(200)

      await call('post', `/chat/conversations/${conversationId}/archive`, finTA).expect(404)
      await call('post', `/chat/conversations/${conversationId}/archive`, user).expect(204)
      const after = (await call('get', '/chat/conversations', user).expect(200)).body as { items: unknown[] }
      expect(after.items).toHaveLength(0)
      expect(
        await ownerDb().auditEntry.count({ where: { action: 'chat.archived', targetId: conversationId } }),
      ).toBe(1)
    })
  })

  describe('US5 운영 통제', () => {
    it('채팅 한도 설정 검증·감사, 평가는 본인만', async () => {
      const settings = (await call('get', '/admin/ai/settings', admin).expect(200)).body as {
        etag: string
        chatDailyLimit: number
      }
      expect(settings.chatDailyLimit).toBe(50)
      for (const bad of [0, 501])
        await call('put', '/admin/ai/settings', admin)
          .set('If-Match', settings.etag)
          .send({ chatDailyLimit: bad })
          .expect(400)
      const saved = (
        await call('put', '/admin/ai/settings', admin)
          .set('If-Match', settings.etag)
          .send({ chatDailyLimit: 120 })
          .expect(200)
      ).body as { chatDailyLimit: number }
      expect(saved.chatDailyLimit).toBe(120)
      const log = await ownerDb().auditEntry.findFirstOrThrow({
        where: { action: 'advisor.settings_updated' },
        orderBy: { occurredAt: 'desc' },
      })
      expect(log.after).toMatchObject({ chatDailyLimit: 120 })

      const { turn } = await ask(finTA, { question: '평가할 답' })
      await call('put', `/chat/turns/${turn?.id}/feedback`, finTA2).send({ value: 'helpful' }).expect(404)
      await call('put', `/chat/turns/${turn?.id}/feedback`, finTA).send({ value: 'helpful' }).expect(204)
      expect(((await call('get', `/chat/turns/${turn?.id}`, finTA).expect(200)).body as Turn).feedback).toBe(
        'helpful',
      )

      const today = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10)
      const metrics = (await call('get', `/admin/ai/metrics?from=${today}&to=${today}`, admin).expect(200))
        .body as { chat: { turns: number; failed: number; helpfulRate: number | null } }
      expect(metrics.chat.turns).toBeGreaterThan(5)
      expect(metrics.chat.failed).toBeGreaterThan(0)
      expect(metrics.chat.helpfulRate).toBe(1)
    })
  })
})
