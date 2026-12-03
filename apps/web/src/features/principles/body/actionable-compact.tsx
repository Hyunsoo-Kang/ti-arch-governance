import { ShieldCheck, Sparkles } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { type Actionable, filledImpacts, hasException, IMPACT_ICONS } from './body-model'
import { CheckList, ColumnHead, Empty, PracticeList } from './body-parts'

/** 넓은 화면에서 단 하나만 굴린다(페이지는 그대로). 굴릴 수 있으니 키보드로도 닿게 한다 */
export const catalogColumn =
  'flex min-w-0 flex-col gap-3 rounded-lg focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset xl:min-h-0 xl:overflow-y-auto xl:overscroll-contain xl:pr-1 xl:after:pointer-events-none xl:after:sticky xl:after:bottom-0 xl:after:-mt-6 xl:after:block xl:after:h-8 xl:after:shrink-0 xl:after:bg-gradient-to-t xl:after:from-background xl:after:to-transparent'

export function ActionableCompact({ body, idPrefix }: { body: Actionable; idPrefix: string }): ReactNode {
  const t = useTranslations('principles.body')
  const impacts = filledImpacts(body.impacts)
  const { conditions, process } = body.exceptions
  const sub = 'text-[11px] font-bold tracking-wide text-muted'
  return (
    <div className="grid gap-8 lg:grid-cols-2 xl:h-full xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.1fr)_minmax(0,1fr)] xl:gap-6">
      <section aria-labelledby={`${idPrefix}-why`} tabIndex={0} className={catalogColumn}>
        <ColumnHead id={`${idPrefix}-why`}>{t('why')}</ColumnHead>
        <div>
          <h4 className={sub}>{t('problem')}</h4>
          {body.problem.trim() ? (
            <p className="mt-1 text-[14px] leading-6 break-words whitespace-pre-line text-foreground/90">
              {body.problem}
            </p>
          ) : (
            <div className="mt-1">
              <Empty />
            </div>
          )}
        </div>
        <div>
          <h4 className={sub}>{t('benefits')}</h4>
          {body.benefits.length === 0 ? (
            <div className="mt-1">
              <Empty />
            </div>
          ) : (
            <ul className="mt-1.5 flex flex-col gap-2">
              {body.benefits.map((item, i) => (
                <li key={i} className="flex gap-2.5 text-[14px] leading-6">
                  <Sparkles aria-hidden strokeWidth={1.75} className="mt-1 size-3.5 shrink-0 text-link" />
                  <span className="min-w-0 break-words">{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {impacts.length > 0 ? (
          <div className="rounded-xl bg-surface px-3.5 py-3">
            <h4 className={sub}>{t('impacts')}</h4>
            <dl className="mt-1.5 flex flex-col gap-2 text-[13px] leading-5">
              {impacts.map((key) => {
                const Icon = IMPACT_ICONS[key]
                return (
                  <div key={key}>
                    <dt className="flex items-center gap-1.5 font-semibold text-muted">
                      <Icon aria-hidden strokeWidth={1.75} className="size-3.5 text-link" />
                      {t(`impact.${key}`)}
                    </dt>
                    <dd className="break-words whitespace-pre-line">{body.impacts[key]}</dd>
                  </div>
                )
              })}
            </dl>
          </div>
        ) : null}
      </section>

      <section aria-labelledby={`${idPrefix}-practice`} tabIndex={0} className={catalogColumn}>
        <ColumnHead id={`${idPrefix}-practice`}>{t('practice')}</ColumnHead>
        <PracticeList kind="dos" items={body.dos} compact headingLevel="h4" />
        <PracticeList kind="donts" items={body.donts} compact headingLevel="h4" />
      </section>

      <section
        aria-labelledby={`${idPrefix}-checks`}
        tabIndex={0}
        className={cn(catalogColumn, 'lg:col-span-2 xl:col-span-1')}
      >
        <ColumnHead id={`${idPrefix}-checks`}>{t('checks')}</ColumnHead>
        <CheckList items={body.checks} compact />
        <div className="rounded-xl bg-surface px-3.5 py-3">
          <h4 className={sub}>{t('exceptions')}</h4>
          {hasException(body.exceptions) ? (
            <dl className="mt-1.5 flex flex-col gap-1 text-[13px] leading-5">
              <dt className="font-semibold text-muted">{t('conditions')}</dt>
              <dd className="break-words whitespace-pre-line">
                {conditions.trim() || <span className="text-muted">{t('empty')}</span>}
              </dd>
              <dt className="mt-1 font-semibold text-muted">{t('process')}</dt>
              <dd className="break-words whitespace-pre-line">{process.trim() || t('processDefault')}</dd>
            </dl>
          ) : (
            <p className="mt-1 flex items-start gap-2 text-[13px] leading-5">
              <ShieldCheck aria-hidden strokeWidth={1.75} className="mt-0.5 size-4 shrink-0 text-link" />
              <span>
                <span className="font-bold">{t('noException')}</span>
                <span className="text-muted"> · {t('noExceptionHint')}</span>
              </span>
            </p>
          )}
        </div>
      </section>
    </div>
  )
}
