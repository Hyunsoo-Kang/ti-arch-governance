import type { Response } from 'express'

/** 중간 장비가 조용한 연결을 끊지 않게(ADR-0025) */
const PING_MS = 15_000

/** SSE 한 프레임(ADR-0025). data는 한 줄 JSON이라 줄바꿈이 섞이지 않는다 */
export const sseFrame = (event: { type: string }): string =>
  `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`

/** 연결 유지용 주석 줄(브라우저 EventSource·파서는 무시한다) */
export const SSE_PING = ': ping\n\n'

export interface SseStream<E extends { type: string }> {
  send(event: E): void
  finish(): void
}

/** SSE 응답을 연다. 클라이언트가 끊으면 보내기를 멈추고, finish는 한 번만 닫는다 */
export function openSse<E extends { type: string }>(res: Response): SseStream<E> {
  res.status(200)
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('X-Accel-Buffering', 'no')
  res.flushHeaders()
  let open = true
  const ping = setInterval(() => open && res.write(SSE_PING), PING_MS)
  res.on('close', () => {
    open = false
    clearInterval(ping)
  })
  return {
    send: (event) => {
      if (open) res.write(sseFrame(event))
    },
    finish: () => {
      if (!open) return
      open = false
      clearInterval(ping)
      res.end()
    },
  }
}
