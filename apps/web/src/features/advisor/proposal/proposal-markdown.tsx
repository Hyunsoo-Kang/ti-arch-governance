'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import ReactMarkdown, { type Components } from 'react-markdown'
import rehypeSanitize from 'rehype-sanitize'
import remarkGfm from 'remark-gfm'
import { citationHref } from '@/shared/lib/citation-href'
import { cn } from '@/shared/lib/cn'
import { ITEM_TONE } from './followup-ui'
import { MermaidDiagram } from './mermaid-diagram'
import { tokenOfHref, withTokenLinks } from './proposal-tokens'

type Citation = Schemas['ProposalCitationDto']

const chip =
  'mx-0.5 inline-flex items-baseline rounded-md px-1.5 py-px align-baseline font-mono text-[11px] font-bold no-underline'

/**
 * 제안 장 본문(054). 인용 토큰은 칩으로: 사내 기록은 그 판 화면으로, 참고 사례는 따로 표시,
 * RFP 쪽·가정은 글자 칩. ```mermaid 블록은 그림으로 그리고 원본 코드를 펼쳐 볼 수 있다.
 */
/** <pre><code class="language-mermaid"> 이면 그 코드 */
function mermaidOf(node: unknown): string | null {
  const code = (node as { children?: HastNode[] } | undefined)?.children?.[0]
  if (code?.tagName !== 'code') return null
  const classes = code.properties?.className
  if (!Array.isArray(classes) || !classes.includes('language-mermaid')) return null
  return (code.children ?? [])
    .map((c) => c.value ?? '')
    .join('')
    .trimEnd()
}

interface HastNode {
  tagName?: string
  value?: string
  properties?: { className?: unknown }
  children?: HastNode[]
}

export function ProposalMarkdown({
  body,
  citations,
  itemStatus,
}: {
  body: string
  citations: Citation[]
  /** 056 가정·질문 상태(키 → 상태). 가정 칩을 상태 색으로 */
  itemStatus?: ReadonlyMap<string, string>
}) {
  const t = useTranslations('advisor.proposal.citation')
  const ts = useTranslations('advisor.proposal.followup.status')
  const byRef = new Map(citations.map((c) => [c.ref, c]))
  const components: Components = {
    a: ({ href, children }) => {
      const token = tokenOfHref(href)
      if (!token) return <span>{children}</span>
      if (token.kind === 'assumption' || token.kind === 'answer') {
        const status = itemStatus?.get(token.key) ?? 'open'
        return (
          <span
            title={ts(status as 'open')}
            className={cn(chip, ITEM_TONE[token.kind === 'answer' ? 'answered' : status] ?? ITEM_TONE.open)}
          >
            {token.label}
          </span>
        )
      }
      if (token.kind !== 'citation')
        return <span className={cn(chip, 'bg-surface-2 text-muted')}>{token.label}</span>
      const known = byRef.get(token.ref)
      const target = citationHref(token.ref)
      const label = (
        <>
          {token.label}
          {known?.reference ? <span className="ml-1 font-sans font-bold">· {t('reference')}</span> : null}
          {known?.verdict === 'superseded' ? (
            <span className="ml-1 font-sans">· {t('superseded')}</span>
          ) : null}
        </>
      )
      const tone = known?.reference ? 'bg-st-needs/12 text-st-needs' : 'bg-primary/10 text-brand'
      return target ? (
        <Link href={target} title={known?.title ?? token.ref} className={cn(chip, tone, 'hover:underline')}>
          {label}
        </Link>
      ) : (
        <span className={cn(chip, tone)}>{label}</span>
      )
    },
    img: ({ alt }) => <span>{alt}</span>,
    pre: ({ node, children }) => {
      const code = mermaidOf(node)
      return code === null ? <pre>{children}</pre> : <MermaidDiagram code={code} />
    },
  }
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[[remarkGfm, { singleTilde: false }]]}
        rehypePlugins={[rehypeSanitize]}
        components={components}
        urlTransform={(url) => url}
        skipHtml
      >
        {withTokenLinks(body)}
      </ReactMarkdown>
    </div>
  )
}
