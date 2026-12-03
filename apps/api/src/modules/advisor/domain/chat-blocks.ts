/**
 * 흘러나온 답 글 → 블록(data-model `chat@1`, research R2). 인용 토큰 `⟦CODE@vN⟧`·`⟦CODE@vN #n⟧`과 의견 표식 `⟦의견⟧`을 뽑는다.
 * 토큰 형식 검사·판정은 application의 인용 검증기가 한다(여기서는 토큰 안 글을 그대로 넘긴다).
 */

export type ChatBlockKind = 'heading' | 'paragraph' | 'list_item' | 'quote' | 'code'

export interface ParsedChatBlock {
  key: string
  kind: ChatBlockKind
  depth: number
  ordered: boolean
  /** 토큰을 뺀 마크다운 인라인 글 */
  text: string
  refs: string[]
  opinion: boolean
}

export const OPINION_TOKEN = '의견'
/** 이 길이 이하의 블록은 사실 주장으로 보지 않는다(맺음말·짧은 연결 문장) */
export const SHORT_BLOCK = 30

const TOKEN = /⟦([^⟦⟧]*)⟧/g
const FENCE = /^\s*```/
const HEADING = /^(#{1,6})\s+(.*)$/
const LIST_ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/
const QUOTE = /^\s*>\s?(.*)$/

function takeTokens(raw: string): { text: string; refs: string[]; opinion: boolean } {
  const refs: string[] = []
  let opinion = false
  const text = raw.replace(TOKEN, (_, inner: string) => {
    const value = inner.trim()
    if (value === OPINION_TOKEN) opinion = true
    else if (value && !refs.includes(value)) refs.push(value)
    return ''
  })
  return {
    text: text
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\s+([.,!?。:;)])/g, '$1')
      .trim(),
    refs,
    opinion,
  }
}

interface Draft {
  kind: ChatBlockKind
  depth: number
  ordered: boolean
  lines: string[]
}

const draft = (kind: ChatBlockKind, lines: string[] = [], depth = 0, ordered = false): Draft => ({
  kind,
  depth,
  ordered,
  lines,
})

/** 마크다운 줄을 차례로 받아 블록 초안으로 묶는다 */
class DraftCollector {
  private readonly drafts: Draft[] = []
  private block: Draft | null = null
  private fence: Draft | null = null

  feed(line: string): void {
    if (this.fence) {
      this.inFence(this.fence, line)
      return
    }
    if (FENCE.test(line)) {
      this.close()
      this.fence = draft('code')
      return
    }
    if (!line.trim()) {
      this.close()
      return
    }
    const heading = HEADING.exec(line)
    if (heading) {
      this.close()
      this.drafts.push(draft('heading', [heading[2] ?? ''], heading[1]?.length ?? 1))
      return
    }
    const item = LIST_ITEM.exec(line)
    if (item) {
      const depth = Math.floor((item[1]?.replace(/\t/g, '  ').length ?? 0) / 2)
      this.start(draft('list_item', [item[3] ?? ''], depth, /\d/.test(item[2] ?? '')))
      return
    }
    const quote = QUOTE.exec(line)
    if (quote) {
      this.quoteLine(quote[1] ?? '')
      return
    }
    if (this.block && this.block.kind !== 'quote') this.block.lines.push(line.trim())
    else this.start(draft('paragraph', [line.trim()]))
  }

  /** 닫히지 않은 코드 블록(멈춘 답)도 버리지 않는다 */
  finish(): Draft[] {
    this.close()
    if (this.fence) this.drafts.push(this.fence)
    return this.drafts
  }

  private inFence(fence: Draft, line: string): void {
    if (!FENCE.test(line)) {
      fence.lines.push(line)
      return
    }
    this.drafts.push(fence)
    this.fence = null
  }

  private quoteLine(text: string): void {
    if (this.block?.kind !== 'quote') this.start(draft('quote'))
    this.block?.lines.push(text)
  }

  private start(block: Draft): void {
    this.close()
    this.block = block
  }

  private close(): void {
    if (this.block) this.drafts.push(this.block)
    this.block = null
  }
}

function toBlock(d: Draft, index: number): ParsedChatBlock {
  const key = `b${index + 1}`
  if (d.kind === 'code')
    return { key, kind: d.kind, depth: 0, ordered: false, text: d.lines.join('\n'), refs: [], opinion: false }
  const { text, refs, opinion } = takeTokens(d.lines.join(d.kind === 'quote' ? '\n' : ' '))
  return { key, kind: d.kind, depth: d.depth, ordered: d.ordered, text, refs, opinion }
}

export function parseChatAnswer(markdown: string): ParsedChatBlock[] {
  const collector = new DraftCollector()
  for (const line of markdown.replace(/\r\n?/g, '\n').split('\n')) collector.feed(line)
  return collector.finish().map(toBlock)
}

/** 근거가 필요 없는 블록인지(제목·의견·코드·짧은 글). 그 밖은 확인된 인용이 하나 이상이어야 grounded */
export const groundExempt = (block: Pick<ParsedChatBlock, 'kind' | 'opinion' | 'text'>): boolean =>
  block.kind === 'heading' || block.kind === 'code' || block.opinion || block.text.length <= SHORT_BLOCK

/** 지운 인용 토큰을 원문에서 뺀다(저장 글·이어 묻기 입력용) */
export function stripTokens(markdown: string, keep: (ref: string) => boolean): string {
  return markdown.replace(TOKEN, (whole, inner: string) => {
    const value = inner.trim()
    return value === OPINION_TOKEN || keep(value) ? whole : ''
  })
}
