'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { SpringCheckbox } from '@/shared/ui/motion/spring-checkbox'
import { CitationChips, GroundBadge } from './claim-item'

type Claim = Schemas['ClaimDto']

const checkKey = (requestId: string) => `advisor.meeting-checks.${requestId}`

/** 미팅 중 체크한 질문 — 이 브라우저에만 남는다(서버에 보내지 않는 메모) */
function useMeetingChecks(requestId: string) {
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set())
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(checkKey(requestId))
      if (raw) setChecked(new Set(JSON.parse(raw) as string[]))
    } catch {
      // 저장소를 못 읽으면 빈 체크로 시작한다 — 메모일 뿐이다
    }
  }, [requestId])
  const toggle = (key: string) =>
    setChecked((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      try {
        window.localStorage.setItem(checkKey(requestId), JSON.stringify([...next]))
      } catch {
        // 저장 실패는 화면 체크만 남긴다
      }
      return next
    })
  return { checked, toggle }
}

/**
 * 사전영업 브리프의 "미팅에서 물어볼 것"(047): 체크리스트. 묻고 나면 체크해 둔다.
 * 질문마다 왜 묻는지(판단 근거)를 한 줄 아래에
 */
export function QuestionChecklist({
  claims,
  requestId,
  anchor,
  attachmentName,
}: {
  claims: readonly Claim[]
  requestId: string
  anchor: (key: string) => string
  attachmentName?: ((id: string) => string) | undefined
}) {
  const t = useTranslations('advisor.brief')
  const { checked, toggle } = useMeetingChecks(requestId)
  return (
    <div className="flex flex-col">
      <p className="py-2 text-xs text-muted">
        {t('asked', { done: claims.filter((c) => checked.has(c.key)).length, total: claims.length })}
      </p>
      <ol className="divide-y">
        {claims.map((c) => {
          const done = checked.has(c.key)
          return (
            <li
              key={c.key}
              id={anchor(c.key)}
              tabIndex={-1}
              className="flex scroll-mt-24 gap-3 py-3 focus:outline-none"
            >
              <SpringCheckbox
                label={c.statement}
                checked={done}
                onCheckedChange={() => toggle(c.key)}
                className="mt-0.5"
              />
              <div className="flex min-w-0 flex-col gap-1.5">
                <p
                  className={cn(
                    'text-[15px] leading-snug font-bold transition-colors',
                    done ? 'text-muted line-through decoration-muted/60' : 'text-foreground',
                  )}
                >
                  {c.statement}
                </p>
                {c.rationale ? (
                  <p className="text-sm leading-relaxed text-muted">
                    <span className="font-bold">{t('why')} </span>
                    {c.rationale}
                  </p>
                ) : null}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-muted">{c.key}</span>
                  {c.concern ? <span className="text-muted"># {c.concern}</span> : null}
                  <GroundBadge claim={c} />
                </div>
                <CitationChips claim={c} attachmentName={attachmentName} />
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** 제안 방향 비교(047): 방향을 나란히 — 같은 높이에서 장점·단점을 맞대어 읽는다 */
export function DirectionsCompare({
  claims,
  anchor,
  attachmentName,
}: {
  claims: readonly Claim[]
  anchor: (key: string) => string
  attachmentName?: ((id: string) => string) | undefined
}) {
  const t = useTranslations('advisor.brief')
  return (
    <div
      className={cn(
        'my-3 grid overflow-hidden rounded-xl border max-md:divide-y md:divide-x',
        claims.length >= 3 ? 'md:grid-cols-3' : claims.length === 2 ? 'md:grid-cols-2' : '',
      )}
    >
      {claims.map((c, i) => (
        <section
          key={c.key}
          id={anchor(c.key)}
          tabIndex={-1}
          aria-label={c.key}
          className="flex scroll-mt-24 flex-col gap-3 p-4 focus:outline-none"
        >
          <p className="flex items-baseline gap-2">
            <span className="font-mono text-sm font-black text-st-needs">{String.fromCharCode(65 + i)}</span>
            <span className="text-sm leading-snug font-bold text-foreground">{c.statement}</span>
          </p>
          <ProsCons label={t('pros')} items={c.pros ?? []} sign="+" tone="text-st-accepted" />
          <ProsCons label={t('cons')} items={c.cons ?? []} sign="−" tone="text-danger" />
          <div className="mt-auto flex flex-col gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-bold text-muted">{c.key}</span>
              <GroundBadge claim={c} />
            </div>
            <details className="text-sm text-muted">
              <summary className="cursor-pointer text-xs font-bold hover:text-foreground">
                {t('rationale')}
              </summary>
              <p className="mt-1 leading-relaxed whitespace-pre-line">{c.rationale}</p>
            </details>
            <CitationChips claim={c} attachmentName={attachmentName} />
          </div>
        </section>
      ))}
    </div>
  )
}

function ProsCons({
  label,
  items,
  sign,
  tone,
}: {
  label: string
  items: readonly string[]
  sign: string
  tone: string
}) {
  if (items.length === 0) return null
  return (
    <div className="flex flex-col gap-1">
      <p className="text-[11px] font-bold text-muted">{label}</p>
      <ul className="flex flex-col gap-1">
        {items.map((item) => (
          <li key={item} className="flex gap-2 text-sm leading-snug text-foreground">
            <span aria-hidden className={cn('shrink-0 font-mono font-black', tone)}>
              {sign}
            </span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** 사전영업 가정(047): 아직 확인 전 — RFP로 이어가면 맞음·바뀜·모름으로 대조된다 */
export function AssumptionList({
  claims,
  anchor,
}: {
  claims: readonly Claim[]
  anchor: (key: string) => string
}) {
  const t = useTranslations('advisor.brief')
  return (
    <ol className="divide-y">
      {claims.map((c) => (
        <li
          key={c.key}
          id={anchor(c.key)}
          tabIndex={-1}
          className="flex scroll-mt-24 items-baseline gap-3 py-3 focus:outline-none"
        >
          <span className="shrink-0 font-mono text-xs font-bold text-muted">{c.key}</span>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-sm leading-snug font-bold text-foreground">{c.statement}</p>
            {c.rationale ? <p className="text-sm leading-relaxed text-muted">{c.rationale}</p> : null}
          </div>
          <span className="ml-auto shrink-0 text-xs font-bold text-st-needs">{t('unverified')}</span>
        </li>
      ))}
    </ol>
  )
}
