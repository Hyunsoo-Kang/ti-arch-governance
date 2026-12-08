import ReactMarkdown, { type Components } from 'react-markdown'
import rehypeSanitize from 'rehype-sanitize'
import remarkGfm from 'remark-gfm'
import { cn } from '@/shared/lib/cn'

const SAFE_PROTOCOL = /^(https?:|mailto:|#|\/)/i
const EXTERNAL = { target: '_blank', rel: 'noopener noreferrer' } as const

function safeHref(href: string | undefined): string | undefined {
  return href && SAFE_PROTOCOL.test(href.trim()) ? href : undefined
}

const components: Components = {
  a: ({ href, children, node: _node, ...rest }) => {
    const safe = safeHref(href)
    if (!safe) return <span>{children}</span>
    const external = /^https?:/i.test(safe)
    return (
      <a
        {...rest}
        href={safe}
        className="font-bold text-link underline-offset-4 hover:underline"
        {...(external ? EXTERNAL : {})}
      >
        {children}
      </a>
    )
  },
  img: ({ src, alt }) => {
    const safe = typeof src === 'string' ? safeHref(src) : undefined
    return safe ? (
      <a href={safe} {...EXTERNAL} className="text-link underline">
        {alt || safe}
      </a>
    ) : (
      <span>{alt}</span>
    )
  },
}

export function Markdown({ source, className }: { source: string; className?: string }) {
  return (
    <div className={cn('markdown', className)}>
      <ReactMarkdown
        // 한국어는 범위를 물결표 하나로 쓴다(5.6~6.x). 취소선은 GFM 원래 문법인 ~~두 개~~만 받는다
        remarkPlugins={[[remarkGfm, { singleTilde: false }]]}
        rehypePlugins={[rehypeSanitize]}
        components={components}
        urlTransform={(url) => url}
        skipHtml
      >
        {source}
      </ReactMarkdown>
    </div>
  )
}
