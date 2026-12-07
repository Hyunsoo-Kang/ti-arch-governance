import type { Schemas } from '@tig/api-client'
import { Landmark } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { SectionHead, stagger } from '@/shared/ui/record'
import { LEVEL_TONE } from '@/shared/lib/level-tone'

export function GroundChips({ grounds }: { grounds: Schemas['AdrGroundDto'][] }) {
  const t = useTranslations('adrs.detail')
  const tl = useTranslations('baselines.levels')
  return (
    <section aria-labelledby="grounds-title" className="m-fade-up flex flex-col gap-3" style={stagger(6)}>
      <SectionHead
        id="grounds-title"
        icon={Landmark}
        title={t('grounds')}
        meta={grounds.length > 0 ? grounds.length : t('none')}
      />
      {grounds.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {grounds.map((g) => (
            <li key={g.citation} className="min-w-0">
              <Link
                href={
                  g.kind === 'principle'
                    ? routes.principles.detail(g.code, g.versionNo)
                    : routes.baselines.detail(g.code, g.versionNo)
                }
                className="group inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl bg-surface px-3 py-2 text-sm transition-colors hover:bg-surface-2"
              >
                <span
                  className={cn(
                    'rounded-md px-1.5 py-0.5 text-[10px] font-black',
                    g.kind === 'principle' ? 'bg-primary/12 text-primary' : 'bg-link/12 text-link',
                  )}
                >
                  {t(`groundKind.${g.kind}`)}
                </span>
                <span className="font-mono text-xs font-bold text-muted group-hover:text-primary">
                  {g.citation}
                </span>
                <span className="min-w-0 truncate font-medium">{g.technology ?? g.name}</span>
                {g.level ? (
                  <span className={cn('text-xs font-bold', LEVEL_TONE[g.level])}>
                    {g.level in LEVEL_TONE ? tl(g.level) : g.level}
                  </span>
                ) : null}
                {g.state !== 'current' ? (
                  <span className="text-xs font-medium text-st-needs">{t(`refState.${g.state}`)}</span>
                ) : null}
                {g.latestVersionNo && g.latestVersionNo > g.versionNo ? (
                  <span className="text-xs text-muted">{t('latestRef', { version: g.latestVersionNo })}</span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
