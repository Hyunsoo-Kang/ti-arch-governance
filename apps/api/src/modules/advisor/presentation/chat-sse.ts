/** SSE 한 프레임(ADR-0025). data는 한 줄 JSON이라 줄바꿈이 섞이지 않는다 */
export const sseFrame = (event: { type: string }): string =>
  `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`

/** 연결 유지용 주석 줄(브라우저 EventSource·파서는 무시한다) */
export const SSE_PING = ': ping\n\n'
