import type { Schemas } from '@tig/api-client'
import { GitBranch, Layers, Link2, type LucideIcon, Network } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { routes } from '@/shared/lib/routes'
import { DeprecateDialog } from '@/shared/review/lifecycle-actions'
import { MetadataEditor } from '@/shared/review/metadata-editor'
import { UserRef } from '@/shared/ui/user-ref'
import { panelCls, ReferencedByList } from '@/shared/review/record-panels'

const chip =
  'inline-flex items-center rounded-full bg-background px-2.5 py-1 text-xs font-bold shadow-[0_0_0_1px_var(--border)] transition-colors hover:text-primary hover:shadow-[0_0_0_1px_var(--primary)]'

export function AdrRelationsPanel({
  code,
  version,
  referencedBy,
}: {
  code: string
  version: Schemas['AdrVersionDto']
  referencedBy: Schemas['LinkDto'][]
}) {
  const t = useTranslations('adrs')
  return (
    <section aria-labelledby="relations-title" className={panelCls}>
      <h2 id="relations-title" className="flex items-center gap-2 text-base font-black text-brand">
        <Link2 aria-hidden className="size-4" />
        {t('detail.relations')}
      </h2>
      <RelationGroup icon={GitBranch} title={t('detail.systems')} empty={t('detail.none')}>
        {version.systems.map((s) => (
          <li key={s.id}>
            <Link href={routes.adrs.bySystem(s)} className={chip}>
              {s.name}
            </Link>
          </li>
        ))}
      </RelationGroup>
      <RelationGroup icon={Layers} title={t('detail.technologies')} empty={t('detail.none')}>
        {version.technologies.map((tech) => (
          <li key={tech.id}>
            <Link href={routes.adrs.byTechnology(tech)} className={chip}>
              {tech.name}
            </Link>
          </li>
        ))}
      </RelationGroup>
      <ReferencedByList
        links={referencedBy}
        title={t('detail.referencedBy')}
        none={t('detail.none')}
        hidden={t('graph.hidden')}
      />
      <Link
        href={routes.adrs.graph(code)}
        className="inline-flex items-center gap-1.5 self-start text-xs font-bold text-link hover:underline"
      >
        <Network aria-hidden className="size-3.5" />
        {t('detail.graph')}
      </Link>
    </section>
  )
}

function RelationGroup({
  icon: Icon,
  title,
  empty,
  children,
}: {
  icon: LucideIcon
  title: string
  empty: string
  children: ReactNode[]
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="flex items-center gap-1.5 text-xs font-bold text-muted">
        <Icon aria-hidden className="size-3.5" />
        {title}
        <span className="font-mono">{children.length}</span>
      </h3>
      {children.length === 0 ? (
        <p className="text-xs text-muted">{empty}</p>
      ) : (
        <ul className="flex flex-wrap gap-1.5">{children}</ul>
      )}
    </div>
  )
}

export function AdrMetadataPanel({
  detail,
  version,
  isCurrent,
}: {
  detail: Schemas['AdrDetailDto']
  version: Schemas['AdrVersionDto']
  isCurrent: boolean
}) {
  const t = useTranslations('adrs.detail')
  const tm = useTranslations('principles.metadata')
  return (
    <section aria-labelledby="meta-title" className={panelCls}>
      <h2 id="meta-title" className="text-base font-black text-brand">
        {tm('title')}
      </h2>
      <MetadataEditor
        detail={detail}
        editable={version.permissions.metadata}
        project={{
          current: detail.project,
          divisions: version.scope.kind === 'common' ? [] : (version.scope.codes ?? []),
        }}
      />
      {version.permissions.deprecate && isCurrent ? (
        <div className="border-t pt-3">
          <DeprecateDialog area="adrs" version={version} approved={version.status === 'approved'} />
        </div>
      ) : null}
      {version.author.id !== detail.owner.id ? (
        <p className="text-xs text-muted">
          {t('author')} <UserRef user={version.author} />
        </p>
      ) : null}
    </section>
  )
}
