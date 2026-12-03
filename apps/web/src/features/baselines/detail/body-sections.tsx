import type { Schemas } from '@tig/api-client'
import { ArrowRight, FileText, Landmark, ListChecks } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { routes } from '@/shared/lib/routes'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { SectionHead, stagger } from '@/shared/ui/record'
import { EffectiveItemsTable } from '../effective-items-table'

type Version = Schemas['BaselineVersionDto']

const refChip =
  'group inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl bg-background px-3 py-1.5 text-sm transition-colors hover:bg-surface-2'

export function OverviewSection({ overview }: { overview: string }) {
  const t = useTranslations('baselines.detail')
  if (!overview.trim()) return null
  return (
    <section aria-labelledby="overview-title" className="m-fade-up flex flex-col gap-2" style={stagger(1)}>
      <SectionHead id="overview-title" icon={FileText} title={t('overview')} />
      <Markdown source={overview} className="max-w-[72ch]" />
    </section>
  )
}

export function ItemsSection({ items }: { items: Version['items'] }) {
  const t = useTranslations('baselines.detail')
  return (
    <section aria-labelledby="items-title" className="m-fade-up flex flex-col gap-3" style={stagger(2)}>
      <SectionHead
        id="items-title"
        icon={ListChecks}
        title={t('items')}
        meta={t('itemCount', { count: items.length })}
      />
      <EffectiveItemsTable items={items} />
    </section>
  )
}

function RefState({
  state,
  versionNo,
  latestVersionNo,
}: {
  state: string
  versionNo: number
  latestVersionNo: number | null
}) {
  const t = useTranslations('baselines.detail')
  return (
    <>
      {state !== 'current' ? (
        <span className="text-xs font-bold text-st-needs">{t(`refState.${state}`)}</span>
      ) : null}
      {latestVersionNo && latestVersionNo > versionNo ? (
        <span className="text-xs text-muted">{t('latestRef', { version: latestVersionNo })}</span>
      ) : null}
    </>
  )
}

export function LineageSection({ version }: { version: Version }) {
  const t = useTranslations('baselines.detail')
  const base = version.base
  return (
    <section aria-labelledby="grounds-title" className="m-fade-up flex flex-col gap-3" style={stagger(5)}>
      <SectionHead
        id="grounds-title"
        icon={Landmark}
        title={t('lineage')}
        meta={version.grounds.length + (base ? 1 : 0) || null}
      />
      <dl className="flex flex-col divide-y divide-border/70 rounded-2xl bg-surface">
        <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:gap-4">
          <dt className="shrink-0 pt-1.5 text-[11px] font-bold tracking-wide text-muted sm:w-24">
            {t('grounds')}
          </dt>
          <dd className="min-w-0 flex-1">
            {version.grounds.length === 0 ? (
              <p className="pt-1 text-sm text-muted">{t('noGrounds')}</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {version.grounds.map((ref) => (
                  <li key={ref.citation} className="min-w-0">
                    <Link href={routes.principles.detail(ref.code, ref.versionNo)} className={refChip}>
                      <span className="rounded-md bg-primary/12 px-1.5 py-0.5 text-[10px] font-black text-primary">
                        {t('groundKind')}
                      </span>
                      <span className="font-mono text-xs font-bold text-muted group-hover:text-primary">
                        {ref.citation}
                      </span>
                      <span className="min-w-0 truncate font-medium">{ref.name}</span>
                      <RefState
                        state={ref.state}
                        versionNo={ref.versionNo}
                        latestVersionNo={ref.latestVersionNo}
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>
        <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:gap-4">
          <dt className="shrink-0 pt-1.5 text-[11px] font-bold tracking-wide text-muted sm:w-24">
            {t('base')}
          </dt>
          <dd className="min-w-0 flex-1">
            {base ? (
              <ol className="flex flex-col items-start gap-1.5 sm:flex-row sm:flex-wrap sm:items-center">
                <li className="min-w-0">
                  <Link href={routes.baselines.detail(base.code, base.versionNo)} className={refChip}>
                    <span className="font-mono text-xs font-bold text-muted group-hover:text-primary">
                      {base.citation}
                    </span>
                    <span className="min-w-0 truncate font-medium">{base.name}</span>
                    <RefState
                      state={base.state}
                      versionNo={base.versionNo}
                      latestVersionNo={base.latestVersionNo}
                    />
                  </Link>
                </li>
                <li aria-hidden className="grid place-items-center px-1 text-muted">
                  <ArrowRight className="size-4 rotate-90 sm:rotate-0" />
                </li>
                <li className="inline-flex min-w-0 items-center gap-2 rounded-xl bg-primary/10 px-3 py-1.5 text-sm">
                  <span className="text-[11px] font-black text-primary">{t('thisBaseline')}</span>
                  <span className="font-mono text-xs font-bold">{version.citation}</span>
                </li>
              </ol>
            ) : (
              <p className="pt-1 text-sm text-muted">{t('noBaseShort')}</p>
            )}
          </dd>
        </div>
      </dl>
    </section>
  )
}
