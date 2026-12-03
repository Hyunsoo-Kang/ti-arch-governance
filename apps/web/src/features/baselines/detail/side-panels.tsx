import type { Schemas } from '@tig/api-client'
import { Link2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { DeprecateDialog } from '@/shared/review/lifecycle-actions'
import { MetadataEditor } from '@/shared/review/metadata-editor'
import { UserRef } from '@/shared/ui/user-ref'
import { panelCls, ReferencedByList } from '@/shared/review/record-panels'

export function BaselineLinksPanel({ referencedBy }: { referencedBy: Schemas['LinkDto'][] }) {
  const t = useTranslations('baselines.detail')
  return (
    <section aria-labelledby="links-title" className={panelCls}>
      <h2 id="links-title" className="flex items-center gap-2 text-base font-black text-brand">
        <Link2 aria-hidden className="size-4" />
        {t('links')}
      </h2>
      <ReferencedByList
        links={referencedBy}
        title={t('referencedBy')}
        none={t('none')}
        hidden={t('hidden')}
      />
    </section>
  )
}

export function BaselineMetadataPanel({
  detail,
  version,
  isCurrent,
}: {
  detail: Schemas['BaselineDetailDto']
  version: Schemas['BaselineVersionDto']
  isCurrent: boolean
}) {
  const t = useTranslations('baselines.detail')
  const tm = useTranslations('principles.metadata')
  return (
    <section aria-labelledby="meta-title" className={panelCls}>
      <h2 id="meta-title" className="text-base font-black text-brand">
        {tm('title')}
      </h2>
      <MetadataEditor detail={detail} editable={version.permissions.metadata} />
      {version.permissions.deprecate && isCurrent ? (
        <div className="border-t pt-3">
          <DeprecateDialog area="baselines" version={version} approved={version.status === 'approved'} />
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
