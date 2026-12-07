import type { Schemas } from '@tig/api-client'
import { FileText, ShieldAlert } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { SectionHead, stagger } from '@/shared/ui/record'
import { LEVEL_TONE } from '@/shared/lib/level-tone'

export function ExceptionSection({
  exception,
}: {
  exception: NonNullable<Schemas['AdrVersionDto']['exception']>
}) {
  const t = useTranslations('adrs.detail')
  const tl = useTranslations('baselines.levels')
  return (
    <section
      aria-labelledby="exception-title"
      className="m-fade-up flex flex-col gap-2 rounded-2xl bg-st-needs/8 p-5"
      style={stagger(1)}
    >
      <h2 id="exception-title" className="flex items-center gap-2 text-sm font-black text-st-needs">
        <ShieldAlert aria-hidden className="size-4" />
        {t('exception')}
      </h2>
      <p className="text-xs text-muted">{t('exceptionLead')}</p>
      <p className="text-sm whitespace-pre-wrap">{exception.reason}</p>
      <ul className="flex flex-wrap gap-1.5 text-xs">
        {exception.conflicts.map((c) => (
          <li
            key={`${c.citation}-${c.technology}`}
            className="inline-flex flex-wrap items-center gap-x-2 rounded-lg bg-background px-2.5 py-1.5"
          >
            <span className="font-bold">{c.technology}</span>
            <span className={cn('font-bold', LEVEL_TONE[c.level])}>
              {c.level in LEVEL_TONE ? tl(c.level) : c.level}
            </span>
            <Link
              href={routes.baselines.detail(c.citation.split('@')[0] ?? c.citation)}
              className="font-mono text-muted hover:text-primary"
            >
              {c.citation}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function ContextSection({ context }: { context: string }) {
  const t = useTranslations('adrs.detail')
  return (
    <section aria-labelledby="context-title" className="m-fade-up flex flex-col gap-2" style={stagger(2)}>
      <SectionHead id="context-title" icon={FileText} title={t('context')} />
      {context.trim() ? (
        <Markdown source={context} className="max-w-[72ch]" />
      ) : (
        <p className="text-sm text-muted">{t('none')}</p>
      )}
    </section>
  )
}
