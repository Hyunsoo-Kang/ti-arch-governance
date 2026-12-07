import { describe, expect, it } from 'vitest'
import { type ChatStreamEvent, parseChatEvent, readChatStream, takeFrames } from './chat-events'

describe('takeFrames', () => {
  it('keeps the unfinished tail for the next read and drops comments', () => {
    const { frames, rest } = takeFrames(
      ': ping\n\nevent: delta\ndata: {"text":"안녕"}\n\nevent: step\ndata: {"st',
    )
    expect(frames).toEqual([{ event: 'delta', data: '{"text":"안녕"}' }])
    expect(rest).toBe('event: step\ndata: {"st')
  })

  it('defaults the event name to message', () => {
    expect(takeFrames('data: {}\n\n').frames).toEqual([{ event: 'message', data: '{}' }])
  })
})

describe('parseChatEvent', () => {
  it('tags known events with their type', () => {
    expect(parseChatEvent({ event: 'delta', data: '{"text":"a"}' })).toEqual({ type: 'delta', text: 'a' })
  })

  it('ignores unknown events', () => {
    expect(parseChatEvent({ event: 'message', data: '{}' })).toBeNull()
  })
})

const TURN =
  'event: turn\ndata: {"turnId":"t1","conversationId":"c1","seq":1,"context":[],"redactions":{}}\n\n'
const DELTA = 'event: delta\ndata: {"text":"안녕"}\n\n'
const ERROR = 'event: error\ndata: {"code":"x","message":"실패"}\n\n'

/** 주어진 조각을 차례로 흘리고, broken이면 끝에서 오류로 끊는다 */
function streamOf(chunks: string[], broken = false): ReadableStream<string> {
  const queue = [...chunks]
  return new ReadableStream<string>({
    pull(controller) {
      const chunk = queue.shift()
      if (chunk !== undefined) controller.enqueue(chunk)
      else if (broken) controller.error(new Error('network'))
      else controller.close()
    },
  })
}

async function read(chunks: string[], broken = false) {
  const events: ChatStreamEvent['type'][] = []
  const end = await readChatStream(streamOf(chunks, broken), (e) => events.push(e.type))
  return { end, events }
}

describe('readChatStream', () => {
  it('finishes on an answer or error event', async () => {
    expect(await read([TURN, DELTA, ERROR])).toEqual({
      end: { kind: 'finished' },
      events: ['turn', 'delta', 'error'],
    })
  })

  it('asks to poll when the stream breaks after the turn event', async () => {
    expect((await read([TURN, DELTA], true)).end).toEqual({ kind: 'cut', turnId: 't1' })
    expect((await read([TURN])).end).toEqual({ kind: 'cut', turnId: 't1' })
  })

  it('reports a lost turn when the stream ends before the turn event', async () => {
    // 회귀: 예전엔 이 경우 질문이 계속 "답하는 중"으로 남아 입력이 영영 막혔다
    expect(await read([], true)).toEqual({ end: { kind: 'lost' }, events: [] })
    expect((await read([': ping\n\n'])).end).toEqual({ kind: 'lost' })
  })
})
