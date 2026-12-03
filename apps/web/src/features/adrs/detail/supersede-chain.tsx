import { ArrowRight, GitBranch } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { SectionHead, stagger } from '@/shared/ui/record'

export function SupersedeChain({
  code,
  title,
  before,
  after,
}: {
  code: string
  title: string
  before: { code: string; title: string }[]
  after: { code: string; title: string } | null
}) {
  const t = useTranslations('adrs')
  if (before.length === 0 && !after) return null
  const node = (item: { code: string; title: string }, kind: 'before' | 'after') => (
    <Link
      href={routes.adrs.detail(item.code)}
      className="group flex min-w-0 flex-col rounded-xl px-3 py-2 transition-colors hover:bg-surface-2"
    >
      <span className="font-mono text-xs font-bold text-muted group-hover:text-primary">{item.code}</span>
      {item.title ? (
        <span
          className={cn(
            'truncate text-sm font-medium',
            kind === 'before' && 'text-muted line-through decoration-muted/50',
          )}
        >
          {item.title}
        </span>
      ) : null}
    </Link>
  )
  return (
    <section aria-labelledby="chain-title" className="m-fade-up flex flex-col gap-3" style={stagger(7)}>
      <SectionHead id="chain-title" icon={GitBranch} title={t('graph.chain')} />
      <ol className="flex flex-col gap-1 rounded-2xl bg-surface p-2 md:flex-row md:items-stretch">
        {before.length > 0 ? (
          <li className="flex min-w-0 flex-col md:flex-1">
            <p className="px-3 pt-1 text-[11px] font-bold text-muted">{t('detail.supersedes')}</p>
            <ul className="flex flex-col">
              {before.map((item) => (
                <li key={item.code}>{node(item, 'before')}</li>
              ))}
            </ul>
          </li>
        ) : null}
        {before.length > 0 ? (
          <li aria-hidden className="grid place-items-center text-muted md:px-1">
            <ArrowRight className="size-4 rotate-90 md:rotate-0" />
          </li>
        ) : null}
        <li className="flex min-w-0 flex-col justify-center rounded-xl bg-background px-3 py-2 md:flex-1">
          <p className="text-[11px] font-bold text-primary">{t('detail.chainThis')}</p>
          <span className="font-mono text-xs font-bold">{code}</span>
          <span className="truncate text-sm font-bold">{title}</span>
        </li>
        {after ? (
          <li aria-hidden className="grid place-items-center text-muted md:px-1">
            <ArrowRight className="size-4 rotate-90 md:rotate-0" />
          </li>
        ) : null}
        {after ? (
          <li className="flex min-w-0 flex-col md:flex-1">
            <p className="px-3 pt-1 text-[11px] font-bold text-st-superseded">{t('detail.supersededBy')}</p>
            {node(after, 'after')}
          </li>
        ) : null}
      </ol>
    </section>
  )
}
