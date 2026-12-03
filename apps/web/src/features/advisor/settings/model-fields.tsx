'use client'

import { CornerDownRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Field, Input } from '@/shared/ui/field'
import { MODEL_NAME_MAX } from '../advisor-constants'
import { ProviderOptions } from '../provider-options'
import { NO_FALLBACK, PROVIDER_MARK, PROVIDERS, type Provider, type Settings } from './settings-options'

type ModelPatch = Partial<
  Pick<Settings, 'primaryProvider' | 'primaryModel' | 'fallbackProvider' | 'fallbackModel'>
>
type SettingsPatch = ModelPatch | ((form: Settings) => ModelPatch)

export function ModelFields({
  form,
  configured,
  onChange,
}: {
  form: Settings
  configured: readonly string[]
  onChange: (patch: SettingsPatch) => void
}) {
  const t = useTranslations('advisor.settings')
  const option = (p: Provider) => ({
    value: p,
    label: t(`provider.${p}`),
    mark: PROVIDER_MARK[p],
    keyed: configured.includes(p),
  })
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className="text-xs font-bold text-muted">{t('primaryProvider')}</span>
        <ProviderOptions
          label={t('primaryProvider')}
          value={form.primaryProvider}
          options={PROVIDERS.map(option)}
          onChange={(primaryProvider) =>
            onChange((f) => ({
              primaryProvider,
              ...(f.fallbackProvider === primaryProvider ? { fallbackProvider: null } : {}),
            }))
          }
        />
      </div>
      <Field label={t('primaryModel')} hint={t('modelHint')}>
        {(props) => (
          <Input
            {...props}
            maxLength={MODEL_NAME_MAX}
            value={form.primaryModel}
            onChange={(event) => onChange({ primaryModel: event.target.value })}
            className="font-mono"
          />
        )}
      </Field>

      <div className="flex items-center gap-2 py-1 text-xs font-bold text-muted">
        <span aria-hidden className="grid size-6 place-items-center rounded-full bg-surface-2">
          <CornerDownRight className="size-3.5" />
        </span>
        {t('retry')}
      </div>

      <div className="flex flex-col gap-4 rounded-xl bg-background/60 p-3 ring-1 ring-border sm:p-4">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-muted">{t('fallbackProvider')}</span>
          <ProviderOptions
            compact
            label={t('fallbackProvider')}
            value={form.fallbackProvider ?? NO_FALLBACK}
            options={[
              { value: NO_FALLBACK, label: t('noFallback') },
              ...PROVIDERS.filter((p) => p !== form.primaryProvider).map(option),
            ]}
            onChange={(value) => onChange({ fallbackProvider: value === NO_FALLBACK ? null : value })}
          />
        </div>
        {form.fallbackProvider ? (
          <div className="m-rise">
            <Field label={t('fallbackModel')}>
              {(props) => (
                <Input
                  {...props}
                  maxLength={MODEL_NAME_MAX}
                  value={form.fallbackModel ?? ''}
                  onChange={(event) => onChange({ fallbackModel: event.target.value })}
                  className="font-mono"
                />
              )}
            </Field>
          </div>
        ) : null}
      </div>
    </div>
  )
}
