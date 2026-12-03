import type { Schemas } from '@tig/api-client'
import { ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { SectionHead, stagger } from '@/shared/ui/record'
import { DUE_ITEMS_SHOWN } from '../project-limits'
import { DueText } from '../project-parts'
import { GRADE_BAR, GRADE_TEXT } from '../project-tones'
import { formatPermille, sharePct } from './detail-model'
import { EMPTY_BOX } from './detail-styles'
import { EmptyState } from '@/shared/ui/empty-state'

type Compliance = Schemas['ProjectComplianceDto']

export function ComplianceSection({ compliance }: { compliance: Compliance }) {
  const t = useTranslations('projects.detail')
  const total = compliance.assessments.length
  return (
    <section aria-labelledby="compliance-title" className="m-fade-up flex flex-col gap-3" style={stagger(4)}>
      <SectionHead
        id="compliance-title"
        icon={ShieldCheck}
        title={t('compliance')}
        meta={total > 0 ? t('count', { n: total }) : undefined}
      />
      {total === 0 ? (
        <EmptyState compact className={EMPTY_BOX} title={t('noAssessments')} />
      ) : (
        <>
          <GradeMix grades={compliance.grades} total={total} />
          <ol className="divide-y rounded-xl bg-background">
            {compliance.assessments.map((a) => (
              <AssessmentRow key={a.code} assessment={a} />
            ))}
          </ol>
          <div className="grid gap-4 md:grid-cols-2">
            <DueActions actions={compliance.actions} />
            <DueExceptions exceptions={compliance.exceptions} />
          </div>
        </>
      )}
    </section>
  )
}

function GradeMix({ grades, total }: { grades: Compliance['grades']; total: number }) {
  const t = useTranslations('projects.detail')
  const parts = GRADE_BAR.filter((g) => grades[g.key] > 0)
  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden className="flex h-2 overflow-hidden rounded-full bg-surface-2">
        {parts.map((g, i) => (
          <span
            key={g.key}
            className={cn('m-grow-x h-full', g.tone)}
            style={{ width: `${sharePct(grades[g.key], total)}%`, ...stagger(i) }}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {parts.map((g) => (
          <li key={g.key} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2 rounded-full', g.tone)} />
            {t(`grade.${g.key}`)}
            <span className="font-mono font-bold tabular-nums">{grades[g.key]}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function AssessmentRow({ assessment: a }: { assessment: Schemas['AssessmentRefDto'] }) {
  const t = useTranslations('projects.detail')
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
      <Link
        href={routes.compliance.detail(a.code)}
        className="w-20 shrink-0 font-mono text-xs font-bold text-link hover:underline"
      >
        {a.code}
      </Link>
      <span className="min-w-0 flex-1 basis-40 truncate text-sm">{a.system.name}</span>
      <span className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
        {a.grade ? (
          <span className={cn('font-bold', GRADE_TEXT[a.grade])}>
            {t(`grade.${a.grade}`)}
            {a.rate !== null ? <span className="ml-1 font-mono">{formatPermille(a.rate)}</span> : null}
          </span>
        ) : (
          <span className="text-muted">{t('grade.pending')}</span>
        )}
        {a.noncompliantItems > 0 ? (
          <span className="text-st-rejected">{t('noncompliantItems', { n: a.noncompliantItems })}</span>
        ) : null}
        {a.openActions > 0 ? (
          <span className="text-muted">{t('openActions', { n: a.openActions })}</span>
        ) : null}
      </span>
    </li>
  )
}

function DueActions({ actions }: { actions: Compliance['actions'] }) {
  const t = useTranslations('projects.detail')
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-xs font-bold text-muted">{t('actions')}</h3>
      {actions.length === 0 ? (
        <p className="text-xs text-muted">{t('noActions')}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {actions.slice(0, DUE_ITEMS_SHOWN).map((x) => (
            <li key={`${x.assessmentCode}-${x.no}`} className="flex min-w-0 items-center gap-2 text-xs">
              <Link
                href={routes.compliance.detail(x.assessmentCode)}
                className="shrink-0 font-mono text-muted hover:text-primary"
              >
                {x.assessmentCode} #{x.no}
              </Link>
              <span className={cn('min-w-0 flex-1 truncate', !x.title && 'text-muted italic')}>
                {x.title ?? t('hiddenTitle')}
              </span>
              <DueText daysLeft={x.daysLeft} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function DueExceptions({ exceptions }: { exceptions: Compliance['exceptions'] }) {
  const t = useTranslations('projects.detail')
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-xs font-bold text-muted">{t('exceptions')}</h3>
      {exceptions.length === 0 ? (
        <p className="text-xs text-muted">{t('noExceptions')}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {exceptions.slice(0, DUE_ITEMS_SHOWN).map((e) => (
            <li
              key={`${e.assessmentCode}-${e.itemKey}`}
              className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs"
            >
              <Link
                href={routes.compliance.detail(e.assessmentCode)}
                className="font-mono text-muted hover:text-primary"
              >
                {e.assessmentCode} {e.itemKey}
              </Link>
              {e.adrCode ? (
                <Link
                  href={routes.adrs.detail(e.adrCode)}
                  className="font-mono font-bold text-link hover:underline"
                >
                  {e.adrCode}
                </Link>
              ) : null}
              <span className="ml-auto">
                {e.expired ? (
                  <span className="font-bold text-st-rejected">{t('expired')}</span>
                ) : e.expiresOn ? (
                  <DueText daysLeft={e.daysLeft} />
                ) : (
                  <span className="text-muted">{t('noExpiry')}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
