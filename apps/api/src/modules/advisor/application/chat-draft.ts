import { CHAT_FLUSH } from './run-limits.js'

/**
 * 흘러나오는 답 글. 묶음 단위로 저장하고(research R1), 저장할 때마다 다른 인스턴스의 멈춤 요청을 확인한다.
 * 저장은 한 줄로 이어 순서를 지킨다.
 */
export class ChatDraft {
  text = ''
  private flushedAt = 0
  private flushedLength = 0
  private flushing = Promise.resolve()

  constructor(
    private readonly save: (text: string) => Promise<void>,
    private readonly checkStop: () => Promise<void>,
  ) {}

  append(text: string): void {
    this.text += text
    this.flush()
  }

  flush(force = false): void {
    const now = Date.now()
    const due =
      now - this.flushedAt >= CHAT_FLUSH.ms || this.text.length - this.flushedLength >= CHAT_FLUSH.chars
    if (!force && !due) return
    this.flushedAt = now
    this.flushedLength = this.text.length
    const snapshot = this.text
    this.flushing = this.flushing.then(async () => {
      await this.save(snapshot)
      await this.checkStop()
    })
  }

  settled(): Promise<void> {
    return this.flushing
  }
}
