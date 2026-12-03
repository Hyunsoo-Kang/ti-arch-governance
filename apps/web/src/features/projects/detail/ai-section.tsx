import type { Schemas } from '@tig/api-client'
import { Bot, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { formatKstDate } from '@/shared/lib/datetime'
import { routes } from '@/shared/lib/routes'
import { SectionHead, stagger } from '@/shared/ui/record'
import { EMPTY_BOX } from './detail-styles'
import { EmptyState } from '@/shared/ui/empty-state'

export function AiSection({ ai }: { ai: Schemas['ProjectAiDto'] }) {
  const t = useTranslations('projects.detail')
  return (
    <section aria-labelledby="ai-title" className="m-fade-up flex flex-col gap-3" style={stagger(5)}>
      <SectionHead
        id="ai-title"
        icon={Bot}
        title={t('ai')}
        meta={ai.total > 0 ? t('aiMeta', { n: ai.total }) : undefined}
      />
      {ai.items.length === 0 ? (
        <EmptyState compact className={EMPTY_BOX} title={t('noAi')} />
      ) : (
        <ul className="flex flex-col gap-1">
          {ai.items.map((r) => (
            <li key={r.id} className="flex min-w-0 items-center gap-3 text-sm">
              <Sparkles aria-hidden className="size-3.5 shrink-0 text-primary" />
              <Link href={routes.advisor.detail(r.id)} className="min-w-0 flex-1 truncate hover:text-primary">
                {r.summary || t(`aiKind.${r.kind}`)}
              </Link>
              <span className="shrink-0 text-xs text-muted">{t(`aiKind.${r.kind}`)}</span>
              <span className="shrink-0 font-mono text-xs text-muted">{formatKstDate(r.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
