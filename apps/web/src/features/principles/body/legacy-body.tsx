import type { Schemas } from '@tig/api-client'
import { FileClock } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { LEGACY_FIELDS } from './body-model'

export function LegacyBadge() {
  const t = useTranslations('principles.body')
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-bold text-muted">
      <FileClock aria-hidden strokeWidth={1.75} className="size-3.5" />
      {t('legacy')}
    </span>
  )
}

export function LegacyBody({
  version,
}: {
  version: Pick<Schemas['PrincipleVersionDto'], 'statement' | 'rationale' | 'implications'>
}) {
  const t = useTranslations('principles')
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <LegacyBadge />
        <p className="text-xs text-muted">{t('body.legacyHint')}</p>
      </div>
      {LEGACY_FIELDS.map((field) => (
        <section key={field} aria-labelledby={`${field}-title`}>
          <h2 id={`${field}-title`} className="text-sm font-black tracking-wide text-muted">
            {t(`editor.field.${field}.label`)}
          </h2>
          {version[field].trim() ? (
            <Markdown source={version[field]} className="mt-2" />
          ) : (
            <p className="mt-2 text-sm text-muted">{t('detail.emptyField')}</p>
          )}
        </section>
      ))}
    </div>
  )
}
