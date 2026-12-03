import type { Schemas } from '@tig/api-client'
import { Link2, ShieldCheck, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { CitationChips } from '../citation-chips'
import { JUDGMENT_TONE } from './detail-badges'
import { CopyCitationButton } from './citation-copy'
import { itemCitation } from './citation-text'
import { adrHref, groundHref } from './detail-links'

type Item = Schemas['AssessmentItemDto']

const SELF_TEXT = {
  met: 'text-st-accepted',
  unmet: 'text-st-rejected',
  na: 'text-muted',
} as const

export async function ItemCard({ item, code, versionNo }: { item: Item; code: string; versionNo: number }) {
  const t = await getTranslations('compliance.detail')
  const tj = await getTranslations('compliance.detail.judgment')
  const ts = await getTranslations('compliance.detail.self')
  const tl = await getTranslations('compliance.detail.level')
  const value = item.judgment.value
  const answer = item.self.answer
  const exceptionHref = item.exception?.adr ? adrHref(item.exception.adr) : null
  return (
    <li id={`item-${item.key}`} className="flex scroll-mt-24 gap-4 p-4 target:bg-primary/5">
      <span className="flex w-14 shrink-0 flex-col items-center gap-1.5">
        <span
          className={cn(
            'grid h-7 min-w-11 place-items-center rounded-full px-2 font-mono text-[11px] font-black',
            value ? JUDGMENT_TONE[value] : 'bg-surface-2 text-muted ring-1 ring-inset ring-muted/30',
          )}
        >
          {item.key}
        </span>
        <CopyCitationButton text={itemCitation(code, versionNo, item.key)} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div>
          <p className="text-sm font-bold">
            {item.kind === 'baseline' && item.technology ? (
              <span className="mr-1.5 text-brand">{item.technology.name}</span>
            ) : null}
            {item.question}
            {item.required ? (
              <span className="ml-1 text-danger" title={t('required')}>
                *
              </span>
            ) : null}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
            {item.area ? (
              <span className="rounded-full bg-surface-2 px-2 py-0.5 font-bold text-muted">{item.area}</span>
            ) : null}
            {item.level ? (
              <span className="rounded-full bg-st-rejected/12 px-2 py-0.5 font-bold text-st-rejected">
                {tl(item.level)}
                {item.versionLabel ? ` · ${item.versionLabel}` : ''}
              </span>
            ) : null}
            {item.evidenceRequired ? (
              <span className="rounded-full bg-surface-2 px-2 py-0.5 font-bold text-muted">
                {t('evidenceRequired')}
              </span>
            ) : null}
            {item.groundChanged ? (
              <span className="rounded-full bg-st-needs/14 px-2 py-0.5 font-bold text-st-needs">
                {t('groundChanged')}
              </span>
            ) : null}
            {item.prefill ? (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold',
                  item.prefill.expired ? 'bg-st-rejected/10 text-st-rejected' : 'bg-link/10 text-link',
                )}
              >
                <Sparkles aria-hidden className="size-3" />
                {item.prefill.expired
                  ? t('prefillExpired', { from: item.prefill.from })
                  : t('prefill', { from: item.prefill.from })}
              </span>
            ) : null}
            {item.grounds.map((g) => (
              <Link
                key={g.label}
                href={groundHref(g)}
                title={g.title ?? undefined}
                className={cn(
                  'font-mono text-muted hover:text-primary',
                  g.retired && 'text-st-needs line-through',
                )}
              >
                {g.label}
              </Link>
            ))}
            {item.adrCandidate ? (
              <span className="text-muted">{t('adrCandidate', { adr: item.adrCandidate })}</span>
            ) : null}
          </div>
        </div>

        <div className="relative grid gap-3 sm:grid-cols-2">
          {item.differs ? (
            <span
              className="absolute -top-2 left-1/2 z-10 hidden -translate-x-1/2 rounded-full bg-st-needs px-2 py-0.5 text-[10px] font-black whitespace-nowrap text-white shadow-card sm:inline"
              aria-hidden
            >
              {t('differs')}
            </span>
          ) : null}
          <div
            className={cn(
              'flex flex-col gap-1.5 rounded-xl border bg-background p-3',
              item.differs && 'border-st-needs/50',
            )}
          >
            <span className="text-[11px] font-black text-muted">{t('selfCheck')}</span>
            <span className={cn('text-sm font-bold', answer ? SELF_TEXT[answer] : 'text-muted')}>
              {answer ? ts(answer) : ts('none')}
            </span>
            {item.self.note ? <p className="text-sm whitespace-pre-wrap">{item.self.note}</p> : null}
            {item.self.links.length > 0 ? (
              <span className="flex flex-wrap gap-2 text-xs">
                {item.self.links.map((l) => (
                  <a
                    key={l.url}
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-link hover:underline"
                  >
                    <Link2 aria-hidden className="size-3" />
                    {l.name || l.url}
                  </a>
                ))}
              </span>
            ) : null}
            {item.self.citations.length > 0 ? <CitationChips citations={item.self.citations} /> : null}
          </div>
          <div
            className={cn(
              'flex flex-col gap-1.5 rounded-xl border bg-background p-3',
              item.differs && 'border-st-needs/50',
            )}
          >
            <span className="text-[11px] font-black text-muted">{t('judgmentLabel')}</span>
            <span className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-xs font-black',
                  value ? JUDGMENT_TONE[value] : 'bg-surface-2 text-muted',
                )}
              >
                {value ? tj(value) : tj('none')}
              </span>
              {item.differs ? (
                <span className="text-[11px] font-bold text-st-needs sm:sr-only">{t('differs')}</span>
              ) : null}
            </span>
            {item.judgment.note ? <p className="text-sm whitespace-pre-wrap">{item.judgment.note}</p> : null}
            {item.judgment.citations.length > 0 ? (
              <CitationChips citations={item.judgment.citations} />
            ) : null}
          </div>
        </div>

        {item.exception ? (
          <div className="flex flex-wrap items-start gap-2 rounded-xl border border-st-waiver/40 bg-st-waiver/6 px-3 py-2 text-xs">
            <ShieldCheck aria-hidden className="mt-0.5 size-3.5 shrink-0 text-st-waiver" />
            <span className="font-black text-st-waiver">{t('exception')}</span>
            {item.exception.kind === 'adr' && item.exception.adr ? (
              exceptionHref ? (
                <Link href={exceptionHref} className="font-mono font-bold text-link hover:underline">
                  {item.exception.adr}
                </Link>
              ) : (
                <span className="font-mono font-bold">{item.exception.adr}</span>
              )
            ) : (
              <span className="min-w-0 flex-1 whitespace-pre-wrap">{item.exception.reason}</span>
            )}
            {item.exception.expiresOn ? (
              <span className="ml-auto text-muted tabular-nums">
                {t('expiresOn', { date: formatKstDate(item.exception.expiresOn) })}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  )
}
