'use client'

import { AlertTriangle, AppWindow, Building2, Database, Server, type LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { STATUS_ICON, type VersionStatus } from '@/shared/ui/status-badge'

export type AreaCode = 'AA' | 'TA' | 'DA'

/** 영역마다 아이콘·글자색·옅은 바탕(색 띠 없이 바탕 틴트로만 구분한다) */
export const AREA_STYLE: Record<AreaCode, { icon: LucideIcon; text: string; tint: string; fill: string }> = {
  AA: { icon: AppWindow, text: 'text-area-aa', tint: 'bg-area-aa/10', fill: 'bg-area-aa' },
  TA: { icon: Server, text: 'text-area-ta', tint: 'bg-area-ta/10', fill: 'bg-area-ta' },
  DA: { icon: Database, text: 'text-area-da', tint: 'bg-area-da/10', fill: 'bg-area-da' },
}

/** 영역 배지: 아이콘 + 약어. 화면 읽기 프로그램에는 영역 전체 이름을 읽어 준다 */
export function AreaBadge({ area, className }: { area: AreaCode; className?: string }) {
  const t = useTranslations('principles.catalog.area')
  const { icon: Icon, text, tint } = AREA_STYLE[area]
  return (
    <span
      title={t(area)}
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 font-mono text-[11px] font-bold tracking-wide',
        text,
        tint,
        className,
      )}
    >
      <Icon aria-hidden strokeWidth={2} className="size-3.5" />
      <span aria-hidden>{area}</span>
      <span className="sr-only">{t(area)}</span>
    </span>
  )
}

/** 적용 범위 칩. 전사 공통은 건물 아이콘, 부문은 이름 칩(넘치면 +N) */
export function ScopeChips({
  scope,
  names,
  max = 2,
  className,
}: {
  scope: { kind: 'common' | 'divisions'; codes?: string[] }
  names: Record<string, string>
  max?: number
  className?: string
}) {
  const t = useTranslations('principles.list')
  const chip =
    'inline-flex h-6 items-center gap-1 rounded-full bg-surface-2/70 px-2 text-xs font-medium text-foreground/85'
  if (scope.kind === 'common')
    return (
      <span className={cn('flex flex-wrap gap-1', className)}>
        <span className={chip}>
          <Building2 aria-hidden strokeWidth={1.75} className="size-3.5 text-muted" />
          {t('common')}
        </span>
      </span>
    )
  const codes = scope.codes ?? []
  const shown = codes.slice(0, max)
  const rest = codes.slice(max)
  return (
    <span className={cn('flex flex-wrap gap-1', className)}>
      {shown.map((code) => (
        <span key={code} className={chip}>
          {names[code] ?? code}
        </span>
      ))}
      {rest.length > 0 ? (
        <span className={cn(chip, 'text-muted')} title={rest.map((c) => names[c] ?? c).join(', ')}>
          {t('moreScopes', { count: rest.length })}
        </span>
      ) : null}
    </span>
  )
}

/** 상태: 아이콘 + 글자(테두리·배지 없이) */
export function StatusMark({
  status,
  needsReview = false,
  className,
}: {
  status: VersionStatus
  needsReview?: boolean
  className?: string
}) {
  const t = useTranslations('status')
  const { icon: Icon, tone } = STATUS_ICON[status]
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px]', className)}>
      <span className={cn('inline-flex items-center gap-1.5 font-semibold', tone)}>
        <Icon aria-hidden strokeWidth={2} className="size-4" />
        {t(status)}
      </span>
      {needsReview ? (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-st-needs">
          <AlertTriangle aria-hidden strokeWidth={2} className="size-3.5" />
          {t('needs_review')}
        </span>
      ) : null}
    </span>
  )
}

/** 검색어를 강조한 글자. 대소문자는 가리지 않는다 */
export function Highlight({ text, needle }: { text: string; needle: string }): ReactNode {
  if (!needle) return text
  const lower = text.toLowerCase()
  const parts: ReactNode[] = []
  let at = 0
  for (let hit = lower.indexOf(needle); hit !== -1; hit = lower.indexOf(needle, at)) {
    if (hit > at) parts.push(text.slice(at, hit))
    parts.push(
      <mark key={hit} className="rounded-sm bg-st-needs/20 px-0.5 text-inherit">
        {text.slice(hit, hit + needle.length)}
      </mark>,
    )
    at = hit + needle.length
  }
  if (at < text.length) parts.push(text.slice(at))
  return parts
}

/** 마크다운을 한 줄 평문으로(목록 발췌·검색 일치 조각용) */
export function plainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/[*_`~|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 검색어 주변 조각(앞뒤 몇 글자). 없으면 null */
export function snippetAround(text: string, needle: string, radius = 28): string | null {
  if (!needle) return null
  const hit = text.toLowerCase().indexOf(needle)
  if (hit === -1) return null
  const start = Math.max(0, hit - radius)
  const end = Math.min(text.length, hit + needle.length + radius)
  return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`
}

/** 본문 안 링크(마크다운 링크·맨 주소)를 중복 없이 모은다 */
export function linksIn(...sources: string[]): { label: string; href: string }[] {
  const seen = new Map<string, string>()
  for (const source of sources) {
    for (const m of source.matchAll(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]+)\)/g)) {
      const [, label, href] = m
      if (label && href && !seen.has(href)) seen.set(href, label)
    }
    const bare = source.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, ' ')
    for (const m of bare.matchAll(/https?:\/\/[^\s<>)\]]+/g)) {
      const href = m[0].replace(/[.,;:!?]+$/, '')
      if (!seen.has(href)) seen.set(href, href.replace(/^https?:\/\//, ''))
    }
  }
  return [...seen].map(([href, label]) => ({ href, label }))
}
