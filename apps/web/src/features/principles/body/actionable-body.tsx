import { ShieldCheck, Sparkles } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import {
  type Actionable,
  filledImpacts,
  hasException,
  hasResponse,
  IMPACT_COLS,
  IMPACT_ICONS,
  type LinkView,
} from './body-model'
import {
  CheckList,
  CitedBy,
  Empty,
  Glance,
  PracticeList,
  reveal,
  revealDelay,
  SectionHead,
} from './body-parts'
import { ResponseBody } from './response-body'

export function ActionableBody({
  body,
  referencedBy,
  scope,
  requirement = false,
}: {
  body: Actionable
  referencedBy: LinkView[]
  scope?: string
  /** 요구사항 원칙(061)이면 대응 전략 구역을 보인다 */
  requirement?: boolean
}) {
  const t = useTranslations('principles.body')
  const reviews = referencedBy.filter((l) => l.citation.startsWith('REV-'))
  const adrs = referencedBy.filter((l) => l.citation.startsWith('ADR-'))
  const impacts = filledImpacts(body.impacts)
  const { conditions, process } = body.exceptions
  const excepted = hasException(body.exceptions)

  if (requirement) return <RequirementBody body={body} reviews={reviews} scope={scope} />

  return (
    <div className="flex flex-col gap-12">
      <section aria-labelledby="body-statement" className={cn('flex flex-col gap-5', reveal)}>
        <h2
          id="body-statement"
          className="flex items-center gap-2.5 text-sm font-black tracking-[0.08em] text-link"
        >
          <span aria-hidden className="size-1.5 rounded-full bg-link" />
          {t('statement')}
        </h2>
        {body.statement.trim() ? (
          <p className="max-w-[30em] text-[1.5rem] leading-[1.45] font-bold tracking-[-0.02em] text-balance break-keep text-foreground sm:text-[1.875rem]">
            {body.statement}
          </p>
        ) : (
          <Empty />
        )}
        <Glance body={body} scope={scope} hasException={excepted} requirement={requirement} />
      </section>

      <section
        aria-labelledby="body-why"
        className={cn('flex scroll-mt-24 flex-col gap-5', reveal)}
        style={revealDelay(1)}
      >
        <SectionHead id="body-why" n={1} title={t('why')} />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <h3 className="text-xs font-bold tracking-wide text-muted">{t('problem')}</h3>
            {body.problem.trim() ? (
              <p className="mt-2 text-[15px] leading-7 break-words whitespace-pre-line text-foreground/90">
                {body.problem}
              </p>
            ) : (
              <div className="mt-2">
                <Empty />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold tracking-wide text-muted">{t('benefits')}</h3>
            {body.benefits.length === 0 ? (
              <div className="mt-2">
                <Empty />
              </div>
            ) : (
              <ul className="mt-3 flex flex-col gap-3">
                {body.benefits.map((item, i) => (
                  <li key={i} className="flex gap-3 text-[15px] leading-relaxed">
                    <span
                      aria-hidden
                      className="grid size-7 shrink-0 place-items-center rounded-lg bg-link/10 text-link"
                    >
                      <Sparkles strokeWidth={1.75} className="size-3.5" />
                    </span>
                    <span className="min-w-0 pt-0.5 break-words">{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="body-practice"
        className={cn('flex scroll-mt-24 flex-col gap-5', reveal)}
        style={revealDelay(2)}
      >
        <SectionHead id="body-practice" n={2} title={t('practice')} />
        <div className="grid gap-4 md:grid-cols-2">
          <PracticeList kind="dos" items={body.dos} />
          <PracticeList kind="donts" items={body.donts} />
        </div>
      </section>

      <section
        aria-labelledby="body-checks"
        className={cn('flex scroll-mt-24 flex-col gap-5', reveal)}
        style={revealDelay(3)}
      >
        <SectionHead id="body-checks" n={3} title={t('checks')} lead={t('checksLead')} />
        <CheckList items={body.checks} />
        <CitedBy title={t('usedByReviews')} links={reviews} />
      </section>

      <section
        aria-labelledby="body-exceptions"
        className={cn('flex scroll-mt-24 flex-col gap-5', reveal)}
        style={revealDelay(4)}
      >
        <SectionHead id="body-exceptions" n={4} title={t('exceptions')} />
        <div className="rounded-2xl bg-surface p-5 sm:p-6">
          {excepted ? (
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
              <dt className="text-xs font-bold text-muted sm:pt-1">{t('conditions')}</dt>
              <dd className="text-[15px] leading-7 break-words whitespace-pre-line">
                {conditions.trim() || <span className="text-muted">{t('empty')}</span>}
              </dd>
              <dt className="text-xs font-bold text-muted sm:pt-1">{t('process')}</dt>
              <dd className="text-[15px] leading-7 break-words whitespace-pre-line">
                {process.trim() || t('processDefault')}
              </dd>
            </dl>
          ) : (
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-xl bg-background text-link shadow-sm"
              >
                <ShieldCheck strokeWidth={1.75} className="size-5" />
              </span>
              <div>
                <p className="font-bold">{t('noException')}</p>
                <p className="text-xs text-muted">{t('noExceptionHint')}</p>
              </div>
            </div>
          )}
          <CitedBy title={t('exceptionAdrs')} links={adrs} />
        </div>
      </section>

      <section
        aria-labelledby="body-impacts"
        className={cn('flex scroll-mt-24 flex-col gap-5', reveal)}
        style={revealDelay(5)}
      >
        <SectionHead id="body-impacts" n={5} title={t('impacts')} />
        {impacts.length === 0 ? (
          <Empty />
        ) : (
          <dl
            className={cn(
              'grid divide-y rounded-2xl border sm:divide-x sm:divide-y-0',
              IMPACT_COLS[impacts.length],
            )}
          >
            {impacts.map((key) => {
              const Icon = IMPACT_ICONS[key]
              return (
                <div key={key} className="flex min-w-0 flex-col gap-2 p-5">
                  <dt className="flex items-center gap-2 text-sm font-bold text-foreground">
                    <Icon aria-hidden strokeWidth={1.75} className="size-4 text-link" />
                    {t(`impact.${key}`)}
                  </dt>
                  <dd className="text-sm leading-6 break-words whitespace-pre-line text-foreground/85">
                    {body.impacts[key]}
                  </dd>
                </div>
              )
            })}
          </dl>
        )}
      </section>

      {hasResponse(body.response) ? (
        <section
          aria-labelledby="body-response"
          className={cn('flex scroll-mt-24 flex-col gap-5', reveal)}
          style={revealDelay(6)}
        >
          <SectionHead id="body-response" n={6} title={t('responseTitle')} lead={t('responseLead')} />
          <ResponseBody response={body.response} />
        </section>
      ) : null}
    </div>
  )
}

/** 요구사항 원칙(062): 요구사항 · 출처 · 세부 요구사항 · 준수 확인 질문 · 대응 전략 */
function RequirementBody({
  body,
  reviews,
  scope,
}: {
  body: Actionable
  reviews: LinkView[]
  scope?: string | undefined
}) {
  const t = useTranslations('principles.body')
  return (
    <div className="flex flex-col gap-12">
      <section aria-labelledby="body-statement" className={cn('flex flex-col gap-5', reveal)}>
        <h2
          id="body-statement"
          className="flex items-center gap-2.5 text-sm font-black tracking-[0.08em] text-link"
        >
          <span aria-hidden className="size-1.5 rounded-full bg-link" />
          {t('requirement.statement')}
        </h2>
        {body.statement.trim() ? (
          <p className="max-w-[30em] text-[1.5rem] leading-[1.45] font-bold tracking-[-0.02em] text-balance break-keep text-foreground sm:text-[1.875rem]">
            {body.statement}
          </p>
        ) : (
          <Empty />
        )}
        <Glance body={body} scope={scope} hasException={false} requirement />
        {body.problem.trim() ? (
          <p className="text-sm text-muted">
            <span className="mr-2 font-bold text-foreground/80">{t('requirement.source')}</span>
            <span className="whitespace-pre-line">{body.problem}</span>
          </p>
        ) : null}
      </section>

      <section
        aria-labelledby="body-practice"
        className={cn('flex scroll-mt-24 flex-col gap-5', reveal)}
        style={revealDelay(1)}
      >
        <SectionHead id="body-practice" n={1} title={t('requirement.details')} />
        {body.dos.length === 0 ? (
          <Empty />
        ) : (
          <ol className="flex flex-col divide-y rounded-2xl border">
            {body.dos.map((item, i) => (
              <li key={i} className="flex gap-3 p-4 text-[15px] leading-relaxed">
                <span aria-hidden className="w-6 shrink-0 font-mono text-xs font-bold text-link tabular-nums">
                  {i + 1}
                </span>
                <span className="min-w-0 break-words">{item}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section
        aria-labelledby="body-checks"
        className={cn('flex scroll-mt-24 flex-col gap-5', reveal)}
        style={revealDelay(2)}
      >
        <SectionHead id="body-checks" n={2} title={t('checks')} lead={t('checksLead')} />
        <CheckList items={body.checks} />
        <CitedBy title={t('usedByReviews')} links={reviews} />
      </section>

      <section
        aria-labelledby="body-response"
        className={cn('flex scroll-mt-24 flex-col gap-5', reveal)}
        style={revealDelay(3)}
      >
        <SectionHead id="body-response" n={3} title={t('responseTitle')} lead={t('responseLead')} />
        <ResponseBody response={body.response} />
      </section>
    </div>
  )
}
