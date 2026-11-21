import type { Schemas } from '@tig/api-client'
import { getTranslations } from 'next-intl/server'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { NeedsReviewBadge } from '@/shared/ui/status-badge'

type Area = Schemas['CatalogAreaDto']
const FIELDS = ['rationale', 'implications'] as const

export async function CatalogBody({
  areas,
  divisionNames,
  print = false,
}: {
  areas: Area[]
  divisionNames: Record<string, string>
  print?: boolean
}) {
  const t = await getTranslations('principles')
  const filled = areas.filter((a) => a.principles.length > 0)
  if (filled.length === 0)
    return (
      <p className="rounded-2xl border bg-surface p-10 text-center text-sm text-muted">
        {t('catalog.empty')}
      </p>
    )
  return (
    <div className="flex flex-col gap-12">
      {filled.map((area) => (
        <section
          key={area.area}
          id={`area-${area.area}`}
          aria-labelledby={`area-${area.area}-title`}
          className="scroll-mt-24"
        >
          <h2 id={`area-${area.area}-title`} className="mb-6 flex items-baseline gap-3 border-b pb-3">
            <span className="text-2xl font-black text-brand">{t(`catalog.area.${area.area}`)}</span>
            <span className="text-sm text-muted">
              {t('catalog.count', { count: area.principles.length })}
            </span>
          </h2>
          <ol className="flex flex-col gap-8">
            {area.principles.map((p, i) => (
              <li key={p.code} id={p.code} className="catalog-entry scroll-mt-24 break-inside-avoid">
                <article className={print ? '' : 'rounded-2xl border bg-surface p-6'}>
                  <header className="flex flex-col gap-1.5">
                    <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <span className="font-mono font-bold">{p.citation}</span>
                      <span>
                        {p.scope.kind === 'common'
                          ? t('editor.scope.common')
                          : (p.scope.codes ?? []).map((c) => divisionNames[c] ?? c).join(' · ')}
                      </span>
                      {p.needsReview && !print ? <NeedsReviewBadge /> : null}
                    </p>
                    <h3 className="text-xl font-black text-brand">
                      {t('catalog.numbered', { n: i + 1, name: p.name })}
                    </h3>
                  </header>
                  <Markdown source={p.statement} className="mt-3 text-[15px] font-bold" />
                  {FIELDS.map((field) => (
                    <div key={field} className="mt-4">
                      <h4 className="text-xs font-black tracking-wide text-muted">
                        {t(`editor.field.${field}.label`)}
                      </h4>
                      <Markdown source={p[field]} className="mt-1 text-sm" />
                    </div>
                  ))}
                </article>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
