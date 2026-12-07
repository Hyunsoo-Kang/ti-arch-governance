import type { Schemas } from '@tig/api-client'
import { CircleDot, Layers } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { LEVEL_META } from '@/shared/ui/level-badge'
import { SectionHead, stagger } from '@/shared/ui/record'
import { baselineCodeOf } from '../project-routes'
import { EMPTY_BOX } from './detail-styles'
import { EmptyState } from '@/shared/ui/empty-state'

type Tech = Schemas['TechConformanceDto']

export function TechSection({ technologies, divisionName }: { technologies: Tech[]; divisionName: string }) {
  const t = useTranslations('projects.detail')
  const flagged = technologies.filter((x) => x.level === 'prohibited' || x.level === 'sunset').length
  return (
    <section
      aria-labelledby="tech-title"
      className="m-fade-up flex scroll-mt-24 flex-col gap-3"
      style={stagger(3)}
    >
      <SectionHead
        id="tech-title"
        icon={Layers}
        title={t('tech')}
        meta={technologies.length > 0 ? t('techMeta', { n: technologies.length, flagged }) : undefined}
      />
      {technologies.length === 0 ? (
        <EmptyState compact className={EMPTY_BOX} title={t('noTech')} />
      ) : (
        <>
          <p className="text-xs text-muted">{t('techLead', { division: divisionName })}</p>
          <ul className="flex flex-col gap-1">
            {technologies.map((x) => (
              <TechRow key={x.id} tech={x} />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function TechRow({ tech: x }: { tech: Tech }) {
  const t = useTranslations('projects.detail')
  const tl = useTranslations('baselines.levels')
  const meta = x.level ? LEVEL_META[x.level] : undefined
  const flagged = x.level === 'prohibited' || x.level === 'sunset'
  const Icon = meta?.icon ?? CircleDot
  return (
    <li
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl px-3 py-2 sm:grid-cols-[minmax(0,1.2fr)_8rem_minmax(0,1fr)]',
        flagged && meta?.tint,
      )}
    >
      <span className="truncate text-sm font-bold">{x.name}</span>
      <span className={cn('inline-flex items-center gap-1 text-xs font-bold', meta?.tone ?? 'text-muted')}>
        <Icon aria-hidden className="size-3.5" />
        {x.level ? tl(x.level) : t('noLevel')}
        {x.sunsetDays !== null ? (
          <span className="ml-1 font-mono">
            {x.sunsetDays < 0 ? t('sunsetPassed', { n: -x.sunsetDays }) : t('sunsetIn', { n: x.sunsetDays })}
          </span>
        ) : null}
      </span>
      <span className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted sm:col-span-1">
        {x.citation ? (
          <Link
            href={routes.baselines.detail(baselineCodeOf(x.citation))}
            className="font-mono hover:text-primary"
          >
            {x.citation}
          </Link>
        ) : null}
        {x.adrs.map((code) => (
          <Link
            key={code}
            href={routes.adrs.detail(code)}
            className="font-mono font-bold text-link hover:underline"
          >
            {code}
          </Link>
        ))}
      </span>
    </li>
  )
}
