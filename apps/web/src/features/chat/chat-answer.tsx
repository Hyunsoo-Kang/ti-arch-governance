'use client'

// 끝난 답(chat@1)을 블록 목록으로 그린다. 인용은 Markdown이 문자열만 받으므로 streaming-reply와 같이 블록 아래 칩 줄로 모은다.
import type { ReactNode } from 'react'
import Link from 'next/link'
import { AlertTriangle, ShieldAlert } from 'lucide-react'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { citationHref } from '@/shared/lib/citation-href'
import { cn } from '@/shared/lib/cn'

// 생성 API 타입(Schemas['ChatBlock'] 등)이 나오기 전까지 계약(openapi.yaml)과 같은 필드 이름으로 둔다.
export type TechnologyVerdictValue =
  'standard' | 'allowed' | 'assess' | 'sunset' | 'sunset_overdue' | 'forbidden'

export interface ChatCitationView {
  ref?: string
  verdict: 'verified' | 'superseded' | 'removed'
  removedReason?: 'not_found_or_forbidden' | 'not_retrieved' | 'invalid_item' | 'not_approved' | 'malformed'
  currentVersionNo?: number
  title?: string
}

export interface ChatBlockView {
  key: string
  kind: 'heading' | 'paragraph' | 'list_item' | 'quote' | 'code'
  depth: number
  ordered: boolean
  text: string
  citations: ChatCitationView[]
  opinion: boolean
  grounded: boolean
  technologyVerdicts: { name: string; verdict: TechnologyVerdictValue; item?: string | null }[]
}

export interface ChatAnswerView {
  blocks: ChatBlockView[]
  stats: { total: number; verified: number; removed: number }
}

export interface TechnologyFactView {
  name: string
  verdict: string
  item?: string | null
  successors?: string[]
}

export type ChatAnswerStatus = 'completed' | 'stopped' | 'failed' | 'streaming'

export interface ChatAnswerLabels {
  ungrounded: string
  opinion: string
  superseded: (n: number) => string
  verdict: (verdict: string) => string
  baselineFacts: string
  successors: (names: string) => string
  removed: (n: number) => string
  verifiedRate: (verified: number, total: number) => string
  stopped: string
}

// 금지·기한 넘긴 퇴출은 위험, 퇴출·검토는 주의 — 색과 함께 판정 글자도 늘 보인다
function verdictTone(verdict: string): string {
  if (verdict === 'forbidden' || verdict === 'sunset_overdue') return 'bg-danger/10 text-danger'
  if (verdict === 'sunset' || verdict === 'assess') return 'bg-st-waiver/12 text-st-waiver'
  if (verdict === 'standard' || verdict === 'allowed') return 'bg-st-accepted/12 text-st-accepted'
  return 'bg-surface-2 text-muted'
}

const CHIP = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] leading-none font-bold'
const LINK_FOCUS = 'focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none'

function TechChip({
  name,
  verdict,
  item,
  labels,
}: {
  name: string
  verdict: string
  item?: string | null
  labels: ChatAnswerLabels
}) {
  const href = item ? citationHref(item) : null
  const body = (
    <>
      {verdict === 'forbidden' || verdict === 'sunset_overdue' ? (
        <ShieldAlert aria-hidden className="size-3" />
      ) : null}
      {name} · {labels.verdict(verdict)}
    </>
  )
  return href ? (
    <Link
      href={href}
      target="_blank"
      className={cn(CHIP, verdictTone(verdict), 'hover:underline', LINK_FOCUS)}
    >
      {body}
    </Link>
  ) : (
    <span className={cn(CHIP, verdictTone(verdict))}>{body}</span>
  )
}

function CitationChip({ citation, labels }: { citation: ChatCitationView; labels: ChatAnswerLabels }) {
  const ref = citation.ref ?? ''
  const href = citationHref(ref)
  const body = (
    <>
      <span className="font-mono">{ref}</span>
      {citation.title ? (
        <span className="max-w-48 truncate font-medium text-muted">{citation.title}</span>
      ) : null}
      {citation.verdict === 'superseded' ? (
        <span className="rounded-full bg-st-waiver/15 px-1.5 text-[10px] text-st-waiver">
          {labels.superseded(citation.currentVersionNo ?? 0)}
        </span>
      ) : null}
    </>
  )
  const base = 'inline-flex items-center gap-1.5 rounded-lg border bg-surface px-2 py-1 text-xs font-bold'
  return href ? (
    <Link
      href={href}
      target="_blank"
      className={cn(
        base,
        'text-foreground transition-colors hover:border-primary hover:text-primary',
        LINK_FOCUS,
      )}
    >
      {body}
    </Link>
  ) : (
    <span className={base}>{body}</span>
  )
}

function BlockChips({ block, labels }: { block: ChatBlockView; labels: ChatAnswerLabels }) {
  // 지운 인용은 하나씩 보이지 않고 답 아래 개수로만 알린다
  const shown = block.citations.filter((c) => c.verdict !== 'removed' && c.ref)
  if (shown.length === 0 && !block.opinion && block.grounded && block.technologyVerdicts.length === 0)
    return null
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      {block.opinion ? <span className={cn(CHIP, 'bg-surface-2 text-muted')}>{labels.opinion}</span> : null}
      {!block.grounded ? (
        <span className={cn(CHIP, 'border border-dashed border-st-waiver text-st-waiver')}>
          <AlertTriangle aria-hidden className="size-3" />
          {labels.ungrounded}
        </span>
      ) : null}
      {shown.map((c, i) => (
        <CitationChip key={`${c.ref}-${i}`} citation={c} labels={labels} />
      ))}
      {block.technologyVerdicts.map((tv) => (
        <TechChip key={tv.name} name={tv.name} verdict={tv.verdict} item={tv.item} labels={labels} />
      ))}
    </div>
  )
}

/** 번호 목록은 같은 깊이에서 이어진 번호 항목끼리 센다(사이에 다른 블록이 끼면 1부터 다시). */
function listNumbers(blocks: ChatBlockView[]): Map<string, number> {
  const numbers = new Map<string, number>()
  const counters: number[] = []
  for (const b of blocks) {
    if (b.kind !== 'list_item') {
      counters.length = 0
      continue
    }
    counters.length = b.depth + 1
    const next = (counters[b.depth] ?? 0) + 1
    counters[b.depth] = b.ordered ? next : 0
    if (b.ordered) numbers.set(b.key, next)
  }
  return numbers
}

function BlockBody({ block, number }: { block: ChatBlockView; number: number | undefined }) {
  switch (block.kind) {
    case 'heading':
      return (
        <div role="heading" aria-level={3} className="pt-2 text-base font-bold text-foreground">
          <Markdown source={block.text} />
        </div>
      )
    case 'list_item':
      return (
        <div className="flex gap-2">
          <span aria-hidden className="w-5 shrink-0 text-right font-mono text-xs leading-relaxed text-muted">
            {number !== undefined ? `${number}.` : '•'}
          </span>
          <Markdown source={block.text} className="min-w-0 flex-1" />
        </div>
      )
    case 'quote':
      return (
        <blockquote className="border-l-2 border-brand pl-3 text-muted">
          <Markdown source={block.text} />
        </blockquote>
      )
    case 'code':
      return (
        <pre className="overflow-x-auto rounded-lg border bg-surface-2 px-3 py-2 font-mono text-xs leading-relaxed">
          <code>{block.text}</code>
        </pre>
      )
    default:
      return <Markdown source={block.text} />
  }
}

export function ChatAnswer({
  answer,
  technologyFacts,
  status,
  labels,
  footer,
}: {
  answer: ChatAnswerView
  technologyFacts: TechnologyFactView[]
  status: ChatAnswerStatus
  labels: ChatAnswerLabels
  footer?: ReactNode
}) {
  const numbers = listNumbers(answer.blocks)
  const { total, verified, removed } = answer.stats
  return (
    <div className="flex flex-col gap-3 text-[15px] leading-relaxed text-foreground">
      <div className="flex flex-col gap-3">
        {answer.blocks.map((block) => (
          <div
            key={block.key}
            className={cn(!block.grounded && 'opacity-90')}
            style={
              block.kind === 'list_item' && block.depth > 0
                ? { paddingLeft: `${block.depth * 1.25}rem` }
                : undefined
            }
          >
            <BlockBody block={block} number={numbers.get(block.key)} />
            <div className={cn(block.kind === 'list_item' && 'pl-7')}>
              <BlockChips block={block} labels={labels} />
            </div>
          </div>
        ))}
      </div>

      {technologyFacts.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 border-t pt-3">
          <span className="mr-1 text-[11px] font-bold tracking-wide text-muted">{labels.baselineFacts}</span>
          {technologyFacts.map((f) => (
            <span key={f.name} className="inline-flex items-center gap-1">
              <TechChip name={f.name} verdict={f.verdict} item={f.item} labels={labels} />
              {f.successors && f.successors.length > 0 ? (
                <span className="text-[11px] text-muted">{labels.successors(f.successors.join(', '))}</span>
              ) : null}
            </span>
          ))}
        </div>
      ) : null}

      {removed > 0 || total > 0 || status === 'stopped' || footer ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted">
          {status === 'stopped' ? (
            <span className={cn(CHIP, 'border border-st-waiver text-st-waiver')}>{labels.stopped}</span>
          ) : null}
          {total > 0 ? <span>{labels.verifiedRate(verified, total)}</span> : null}
          {removed > 0 ? <span>{labels.removed(removed)}</span> : null}
          {footer ? <div className="ml-auto">{footer}</div> : null}
        </div>
      ) : null}
    </div>
  )
}
