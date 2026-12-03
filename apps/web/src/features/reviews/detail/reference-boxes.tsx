import type { Schemas } from '@tig/api-client'
import { ExternalLink, Landmark, Layers, Link2 } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { groundHref } from './ground-href'

type Version = Schemas['ReviewVersionDto']
type Citation = Schemas['CitationDto']

export async function ReferenceBoxes({ version }: { version: Version }) {
  const t = await getTranslations('reviews.detail')
  return (
    <section aria-labelledby="refs-title" className="grid gap-3 md:grid-cols-2">
      <h2 id="refs-title" className="sr-only">
        {t('technologies')}
      </h2>
      <RefBox icon={Layers} title={t('technologies')}>
        {version.technologies.length === 0 ? (
          <p className="text-xs text-muted">{t('none')}</p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {version.technologies.map((tech) => (
              <li
                key={tech.id}
                className="inline-flex rounded-full border bg-surface px-2.5 py-1 text-xs font-bold"
              >
                {tech.name}
              </li>
            ))}
          </ul>
        )}
      </RefBox>
      <RefBox icon={Link2} title={t('links')}>
        {version.body.links.length === 0 ? (
          <p className="text-xs text-muted">{t('none')}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {version.body.links.map((l) => (
              <li key={l.url}>
                <a
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-link underline-offset-2 hover:underline"
                >
                  {l.name || l.url}
                  <ExternalLink aria-hidden className="size-3.5" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </RefBox>
      <RefBox icon={Landmark} title={t('grounds')} wide>
        <GroundList grounds={version.grounds} empty={t('none')} retiredLabel={t('retired')} />
      </RefBox>
    </section>
  )
}

function GroundList({
  grounds,
  empty,
  retiredLabel,
}: {
  grounds: Citation[]
  empty: string
  retiredLabel: string
}) {
  if (grounds.length === 0) return <p className="text-xs text-muted">{empty}</p>
  return (
    <ul className="flex flex-col gap-1">
      {grounds.map((g) => (
        <li key={g.label}>
          <Link
            href={groundHref(g)}
            className="group flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg px-2 py-1.5 text-sm hover:bg-surface"
          >
            <span className="font-mono text-xs font-bold text-muted group-hover:text-primary">{g.label}</span>
            {g.title ? <span className="min-w-0 truncate font-medium">{g.title}</span> : null}
            {g.retired ? <span className="text-xs font-bold text-st-needs">{retiredLabel}</span> : null}
          </Link>
        </li>
      ))}
    </ul>
  )
}

function RefBox({
  icon: Icon,
  title,
  wide,
  children,
}: {
  icon: typeof Layers
  title: string
  wide?: boolean
  children: ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-2 rounded-2xl border bg-background p-4', wide && 'md:col-span-2')}>
      <h3 className="flex items-center gap-1.5 text-xs font-black text-muted">
        <Icon aria-hidden className="size-3.5" />
        {title}
      </h3>
      {children}
    </div>
  )
}
