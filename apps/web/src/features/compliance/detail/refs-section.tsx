import type { Schemas } from '@tig/api-client'
import { Layers, type LucideIcon, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { adrHref } from './detail-links'

export async function RefsSection({
  detail,
  version,
}: {
  detail: Schemas['AssessmentDetailDto']
  version: Schemas['AssessmentVersionDto']
}) {
  const t = await getTranslations('compliance.detail')
  return (
    <section aria-labelledby="cmp-tech-title" className="grid gap-3 md:grid-cols-2">
      <RefBox icon={Layers} title={t('technologies')} headingId="cmp-tech-title">
        {version.technologies.length === 0 ? (
          <p className="text-xs text-muted">{t('none')}</p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {version.technologies.map((tech) => (
              <li
                key={tech.id}
                title={tech.from ?? undefined}
                className="inline-flex items-center gap-1.5 rounded-full border bg-surface px-2.5 py-1 text-xs font-bold"
              >
                {tech.name}
                <span className="font-medium text-muted">
                  {t(`techSource.${tech.source}`)}
                  {tech.from ? ` · ${tech.from}` : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
        {version.removedTechnologies.length > 0 ? (
          <div className="mt-2 flex flex-col gap-1">
            <h4 className="text-[11px] font-black text-muted">{t('removedTechnologies')}</h4>
            <ul className="flex flex-col gap-1 text-xs">
              {version.removedTechnologies.map((tech) => (
                <li key={tech.id}>
                  <span className="font-bold line-through decoration-muted/60">{tech.name}</span>
                  <span className="text-muted"> · {tech.reason}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </RefBox>
      <RefBox icon={ShieldCheck} title={t('exceptions')}>
        {(detail.exceptions?.length ?? 0) === 0 ? (
          <p className="text-xs text-muted">{t('exceptionsNone')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {detail.exceptions?.map((e) => {
              const href = e.adr ? adrHref(e.adr) : null
              return (
                <li key={`${e.versionNo ?? 0}:${e.itemKey}`} className="flex flex-col gap-0.5 text-xs">
                  <span className="flex flex-wrap items-center gap-2">
                    <a href={`#item-${e.itemKey}`} className="font-mono font-bold text-brand hover:underline">
                      {e.itemKey}
                    </a>
                    {e.kind === 'adr' && e.adr ? (
                      href ? (
                        <Link href={href} className="font-mono text-link hover:underline">
                          {e.adr}
                        </Link>
                      ) : (
                        <span className="font-mono">{e.adr}</span>
                      )
                    ) : (
                      <span className="font-bold text-muted">{t('exceptionOwn')}</span>
                    )}
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-0.5 text-[10px] font-black',
                        !e.valid
                          ? 'bg-st-rejected/12 text-st-rejected'
                          : e.expiringSoon
                            ? 'bg-st-needs/14 text-st-needs'
                            : 'bg-st-waiver/12 text-st-waiver',
                      )}
                    >
                      {!e.valid ? t('expired') : e.expiringSoon ? t('expiringSoon') : t('valid')}
                    </span>
                  </span>
                  {e.reason ? <span className="text-foreground/80">{e.reason}</span> : null}
                  {e.expiresOn ? (
                    <span className="text-muted tabular-nums">
                      {t('expiresOn', { date: formatKstDate(e.expiresOn) })}
                    </span>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </RefBox>
    </section>
  )
}

function RefBox({
  icon: Icon,
  title,
  headingId,
  children,
}: {
  icon: LucideIcon
  title: string
  headingId?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border bg-background p-4">
      <h3 id={headingId} className="flex items-center gap-1.5 text-xs font-black text-muted">
        <Icon aria-hidden className="size-3.5" />
        {title}
      </h3>
      {children}
    </div>
  )
}
