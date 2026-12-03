import type { Schemas } from '@tig/api-client'
import { CheckCircle2, CircleDashed, Gauge } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { stagger } from '@/shared/ui/record'

export function DecisionLead({ version }: { version: Schemas['AdrVersionDto'] }) {
  const t = useTranslations('adrs.detail')
  const d = version.decision
  return (
    <section
      aria-labelledby="decision-title"
      className={cn(
        'm-fade-up relative overflow-hidden rounded-2xl p-5 sm:p-6',
        d ? 'bg-gradient-to-br from-st-accepted/16 via-st-accepted/8 to-surface' : 'bg-surface',
      )}
      style={stagger(0)}
    >
      <h2
        id="decision-title"
        className={cn(
          'flex items-center gap-2 text-xs font-black tracking-wide',
          d ? 'text-st-accepted' : 'text-muted',
        )}
      >
        {d ? (
          <CheckCircle2 aria-hidden className="size-4" />
        ) : (
          <CircleDashed aria-hidden className="size-4" />
        )}
        {t('decision')}
        {d ? (
          <span className="font-mono font-bold text-st-accepted/90">
            · {t('optionNo', { no: d.optionNo })}
          </span>
        ) : null}
      </h2>
      {d ? (
        <>
          <p className="mt-2 text-2xl leading-snug font-black text-foreground break-keep sm:text-[1.7rem]">
            {d.optionName}
          </p>
          {version.options.length > 1 ? (
            <p className="mt-1 text-xs text-muted">{t('optionsCount', { count: version.options.length })}</p>
          ) : null}
          {d.rationale.trim() ? (
            <div className="mt-4">
              <p className="text-[11px] font-bold tracking-wide text-muted">{t('rationale')}</p>
              <Markdown source={d.rationale} className="mt-1" />
            </div>
          ) : null}
        </>
      ) : (
        <p className="mt-2 text-sm text-muted">{t('noDecision')}</p>
      )}
      {version.drivers.length > 0 ? (
        <div className="mt-4 border-t border-foreground/8 pt-3">
          <p id="drivers-title" className="flex items-center gap-1.5 text-[11px] font-bold text-muted">
            <Gauge aria-hidden className="size-3.5" />
            {t('drivers')}
            <span className="tabular-nums">{version.drivers.length}</span>
          </p>
          <ol aria-labelledby="drivers-title" className="mt-2 flex flex-wrap gap-1.5">
            {version.drivers.map((driver, i) => (
              <li
                key={i}
                className="m-fade-up inline-flex items-center gap-1.5 rounded-full bg-background/80 py-1 pr-3 pl-1 text-sm font-medium shadow-[0_0_0_1px_var(--border)]"
                style={stagger(i + 2)}
              >
                <span className="grid size-5 place-items-center rounded-full bg-primary/12 font-mono text-[10px] font-black text-primary">
                  {i + 1}
                </span>
                {driver}
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </section>
  )
}
