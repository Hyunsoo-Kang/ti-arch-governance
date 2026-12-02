'use client'

// 흐르는 AI 답(designbookmark "Streaming reply" 정신): 새 단어만 blur-in, 끝에 막대 캐럿.
// 닫힌 블록의 인용은 Markdown이 문자열만 받으므로 문단 안이 아니라 블록 아래 칩 줄로 모은다(토큰 위치 보존보다 견고함 우선).
import { Fragment, useState, type JSX, type ReactNode } from 'react'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { cn } from '@/shared/lib/cn'
import {
  OPINION,
  TOKEN_RE,
  extractTokens,
  holdBackPartialToken,
  splitBlocks,
  stripTokens,
} from './stream-text'

const WORD_STEP_MS = 45

interface Labels {
  checking: string
  opinion: string
}

function CheckingChip({ refText, label }: { refText: string; label: string }) {
  return (
    <span
      title={`${label} · ${refText}`}
      className="inline-flex items-center gap-1 rounded-full border border-dashed px-2 py-0.5 align-baseline font-mono text-[11px] leading-none text-muted"
    >
      <span className="size-1.5 rounded-full bg-current opacity-60 motion-safe:animate-pulse" />
      {refText}
    </span>
  )
}

function OpinionTag({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-surface-2 px-2 py-0.5 align-baseline text-[11px] leading-none text-muted">
      {label}
    </span>
  )
}

function TokenChip({ inner, labels }: { inner: string; labels: Labels }) {
  const ref = inner.trim().replace(/\s+/g, ' ')
  return ref === OPINION ? (
    <OpinionTag label={labels.opinion} />
  ) : (
    <CheckingChip refText={ref} label={labels.checking} />
  )
}

function ClosedBlock({ block, labels }: { block: string; labels: Labels }) {
  const { text, refs, opinion } = extractTokens(block)
  return (
    <div>
      {text && <Markdown source={text} />}
      {(refs.length > 0 || opinion) && (
        <div className="mt-1 flex flex-wrap gap-1">
          {opinion && <OpinionTag label={labels.opinion} />}
          {refs.map((ref) => (
            <CheckingChip key={ref} refText={ref} label={labels.checking} />
          ))}
        </div>
      )}
    </div>
  )
}

/** 글자 위치 s가 속한 조각(한 번에 들어온 글)의 시작 위치. */
function batchOf(marks: number[], s: number): number {
  let b = 0
  for (const m of marks) if (m <= s) b = m
  return b
}

function OpenBlock({
  block,
  start,
  marks,
  labels,
  caret,
}: {
  block: string
  start: number
  marks: number[]
  labels: Labels
  caret: ReactNode
}) {
  // 단어마다 key를 글자 위치로 고정 → 다시 그려도 같은 요소라 애니메이션이 다시 돌지 않는다.
  // 지연은 "그 단어가 들어온 조각 안에서 몇 번째인가"로 정해 렌더마다 값이 바뀌지 않게 한다.
  const nodes: ReactNode[] = []
  let batch = -1
  let n = 0
  const word = (s: number, child: ReactNode) => {
    const b = batchOf(marks, s)
    if (b !== batch) {
      batch = b
      n = 0
    }
    const d = n * WORD_STEP_MS
    n += 1
    nodes.push(
      <span key={s} className="m-word" style={{ ['--d' as string]: `${d}ms` }}>
        {child}
      </span>,
    )
  }
  const pushText = (text: string, offset: number) => {
    // 한국어도 공백 기준으로 자르고, 공백·줄바꿈은 그대로 남긴다(pre-wrap).
    let at = offset
    for (const part of text.split(/(\s+)/)) {
      if (part) {
        if (/^\s+$/.test(part)) nodes.push(<Fragment key={`w${at}`}>{part}</Fragment>)
        else word(at, part)
      }
      at += part.length
    }
  }
  let last = 0
  for (const m of block.matchAll(TOKEN_RE)) {
    const i = m.index
    pushText(block.slice(last, i), start + last)
    word(start + i, <TokenChip inner={m[1] ?? ''} labels={labels} />)
    last = i + m[0].length
  }
  pushText(block.slice(last), start + last)
  return (
    <p className="whitespace-pre-wrap">
      {nodes}
      {caret}
    </p>
  )
}

export function StreamingReply({
  text,
  done,
  labels,
  className,
}: {
  text: string
  done: boolean
  labels: Labels
  className?: string
}): JSX.Element {
  const held = done ? text : holdBackPartialToken(text)

  // 조각 경계(글이 늘어날 때마다 직전 길이)를 기억한다. ref 대신 "이전 렌더 값 저장" 상태 패턴 — 렌더 중 ref 읽기를 피한다.
  const [track, setTrack] = useState<{ text: string; marks: number[] }>({ text: '', marks: [0] })
  let marks = track.marks
  if (held !== track.text) {
    marks = held.startsWith(track.text) ? [...track.marks, track.text.length] : [0]
    setTrack({ text: held, marks })
  }

  const { closed, open } = splitBlocks(held, done)
  const caret = done ? null : (
    <span className="m-caret-idle ml-0.5 inline-block h-[1em] w-[2px] translate-y-[0.15em] bg-current" />
  )

  return (
    <div className={cn('space-y-3', className)}>
      <div aria-hidden className="space-y-3">
        {closed.map((block, i) => (
          <ClosedBlock key={i} block={block} labels={labels} />
        ))}
        {open !== null ? (
          <OpenBlock
            block={open}
            start={held.length - open.length}
            marks={marks}
            labels={labels}
            caret={caret}
          />
        ) : (
          caret && <p>{caret}</p>
        )}
      </div>
      <div className="sr-only" aria-live="polite">
        {done ? stripTokens(text) : ''}
      </div>
    </div>
  )
}
