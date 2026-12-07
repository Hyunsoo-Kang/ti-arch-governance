import type { Schemas } from '@tig/api-client'
import { Check, CheckCircle2, type LucideIcon, Scale, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { SectionHead, stagger } from '@/shared/ui/record'

export function OptionsMatrix({ version }: { version: Schemas['AdrVersionDto'] }) {
  const t = useTranslations('adrs.detail')
  const chosen = version.decision?.optionNo
  // 장단점을 하나도 적지 않았으면 빈 칸 대신 대안 이름만 줄로 보인다
  const matrix = version.options.some((o) => o.pros.length + o.cons.length > 0)
  return (
    <section aria-labelledby="options-title" className="m-fade-up flex flex-col gap-3" style={stagger(3)}>
      <SectionHead
        id="options-title"
        icon={Scale}
        title={t('options')}
        meta={version.options.length > 0 ? version.options.length : null}
      />
      {version.options.length === 0 ? (
        <p className="text-sm text-muted">{t('none')}</p>
      ) : (
        <div className="overflow-hidden rounded-2xl bg-surface">
          <div
            aria-hidden
            className={cn(
              'hidden grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)] gap-4 px-4 pt-3 pb-2 text-[11px] font-bold tracking-wide text-muted',
              matrix && 'md:grid',
            )}
          >
            <span>{t('option')}</span>
            <span className="flex items-center gap-1">
              <Check className="size-3.5 text-st-accepted" />
              {t('pros')}
            </span>
            <span className="flex items-center gap-1">
              <X className="size-3.5 text-st-rejected" />
              {t('cons')}
            </span>
          </div>
          <ol className="flex flex-col divide-y divide-border/70">
            {version.options.map((o, i) => {
              const on = o.no === chosen
              return (
                <li
                  key={o.no}
                  id={`option-${o.no}`}
                  className={cn(
                    'm-fade-up grid scroll-mt-24 gap-3 px-4',
                    matrix
                      ? 'grid-cols-2 py-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-4'
                      : 'py-3',
                    on && 'bg-st-accepted/10',
                  )}
                  style={stagger(i + 4)}
                >
                  <div className="col-span-2 flex min-w-0 flex-col gap-2 md:col-span-1">
                    <div className="flex items-start gap-2">
                      <span
                        className={cn(
                          'grid size-6 shrink-0 place-items-center rounded-full font-mono text-[11px] font-black tabular-nums',
                          on ? 'bg-st-accepted text-background' : 'bg-surface-2 text-muted',
                        )}
                      >
                        {o.no}
                      </span>
                      <p className="min-w-0 flex-1 pt-0.5 leading-snug font-bold break-keep">{o.name}</p>
                      {on ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-st-accepted/15 px-2 py-0.5 text-xs font-bold text-st-accepted">
                          <CheckCircle2 aria-hidden className="size-3.5" />
                          {t('chosen')}
                        </span>
                      ) : null}
                    </div>
                    {o.description.trim() ? (
                      <Markdown source={o.description} className="pl-8 text-sm text-muted" />
                    ) : null}
                    {matrix ? <Balance pros={o.pros.length} cons={o.cons.length} /> : null}
                  </div>
                  {matrix ? (
                    <>
                      <Lines label={t('pros')} lines={o.pros} icon={Check} tone="text-st-accepted" />
                      <Lines label={t('cons')} lines={o.cons} icon={X} tone="text-st-rejected" />
                    </>
                  ) : null}
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </section>
  )
}

/** 장단점 막대: 대안마다 꽉 채우고 초록/빨강 비율만 보인다(수는 옆 숫자) — 대안끼리 길이가 달라 비어 보이지 않게 */
function Balance({ pros, cons }: { pros: number; cons: number }) {
  const total = pros + cons
  const t = useTranslations('adrs.detail')
  return (
    <div className="flex items-center gap-2 pl-8 text-[11px] text-muted tabular-nums">
      <span className="flex h-1.5 w-24 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        <span
          className="m-grow-x h-full bg-st-accepted"
          style={{ width: total > 0 ? `${(pros / total) * 100}%` : '0%' }}
        />
        <span
          className="m-grow-x h-full bg-st-rejected"
          style={{ width: total > 0 ? `${(cons / total) * 100}%` : '0%' }}
        />
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="sr-only">
          {t('prosCount', { count: pros })}, {t('consCount', { count: cons })}
        </span>
        <span aria-hidden className="inline-flex items-center gap-0.5 font-bold text-st-accepted">
          <Check strokeWidth={3} className="size-3" />
          {pros}
        </span>
        <span aria-hidden className="inline-flex items-center gap-0.5 font-bold text-st-rejected">
          <X strokeWidth={3} className="size-3" />
          {cons}
        </span>
      </span>
    </div>
  )
}

function Lines({
  label,
  lines,
  icon: Icon,
  tone,
}: {
  label: string
  lines: string[]
  icon: LucideIcon
  tone: string
}) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-[11px] font-bold text-muted md:sr-only">{label}</p>
      {lines.length === 0 ? (
        <p className="text-sm text-muted">—</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {lines.map((line, i) => (
            <li key={i} className="flex gap-2">
              <Icon aria-hidden strokeWidth={2.5} className={cn('mt-[3px] size-3.5 shrink-0', tone)} />
              <span className="min-w-0 break-keep">{line}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
