import { describe, expect, it } from 'vitest'
import { parseChatEvent, takeFrames } from './chat-events'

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
