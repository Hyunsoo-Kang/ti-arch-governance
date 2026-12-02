'use client'

import type { Schemas } from '@tig/api-client'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Alert, Field, Input } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringCheckbox } from '@/shared/ui/motion/spring-checkbox'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'

type Settings = Schemas['AiSettingsDto']
const NONE = '__none__'

/** AI 설정(US7, FR-023): 사용 여부·제공자·모델·하루 한도·부문별 외부 전송 */
export function SettingsForm({ initial }: { initial: Settings }) {
  const t = useTranslations('advisor.settings')
  const problem = useProblemMessage()
  const router = useRouter()
  const [settings, setSettings] = useState(initial)
  const [form, setForm] = useState(initial)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const providers = (['anthropic', 'google'] as const).map((p) => ({
    value: p,
    label: t(`provider.${p}`),
    disabled: !settings.configuredProviders.includes(p),
  }))

  async function save() {
    setState('loading')
    setError(null)
    try {
      const saved = await unwrap(
        api.PUT('/api/v1/admin/ai/settings', {
          params: { header: { 'If-Match': settings.etag } },
          body: {
            enabled: form.enabled,
            primaryProvider: form.primaryProvider,
            primaryModel: form.primaryModel,
            fallbackProvider: form.fallbackProvider ?? null,
            fallbackModel: form.fallbackProvider ? form.fallbackModel : null,
            dailyLimit: form.dailyLimit,
            divisions: form.divisions.map((d) => ({
              code: d.code as 'FIN',
              externalTransfer: d.externalTransfer,
            })),
          },
        }),
      )
      setSettings(saved)
      setForm(saved)
      setState('success')
      window.setTimeout(() => setState('idle'), 800)
      router.refresh()
    } catch (cause) {
      setState('idle')
      setError(cause instanceof ApiError && cause.code === 'conflict' ? t('conflict') : problem(cause))
    }
  }

  return (
    <form
      className="flex max-w-3xl flex-col gap-6 rounded-2xl border bg-surface p-6"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <div className="flex items-start gap-3">
        <SpringCheckbox
          label={t('enabled')}
          checked={form.enabled}
          onCheckedChange={(enabled) => setForm({ ...form, enabled })}
          className="mt-0.5"
        />
        <span className="flex flex-col">
          <span className="text-sm font-bold text-foreground">{t('enabled')}</span>
          <span className="text-xs text-muted">{t('enabledHint')}</span>
        </span>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <SpringDropdown
          label={t('primaryProvider')}
          placeholder={t('primaryProvider')}
          value={form.primaryProvider}
          options={providers.filter((p) => !p.disabled)}
          onChange={(primaryProvider) => setForm({ ...form, primaryProvider })}
        />
        <Field label={t('primaryModel')} hint={t('modelHint')}>
          {(props) => (
            <Input
              {...props}
              maxLength={80}
              value={form.primaryModel}
              onChange={(event) => setForm({ ...form, primaryModel: event.target.value })}
              className="font-mono"
            />
          )}
        </Field>
        <SpringDropdown
          label={t('fallbackProvider')}
          placeholder={t('fallbackProvider')}
          value={form.fallbackProvider ?? NONE}
          options={[
            { value: NONE, label: t('noFallback') },
            ...providers.filter((p) => !p.disabled && p.value !== form.primaryProvider),
          ]}
          onChange={(value) => setForm({ ...form, fallbackProvider: value === NONE ? null : value })}
        />
        {form.fallbackProvider ? (
          <Field label={t('fallbackModel')}>
            {(props) => (
              <Input
                {...props}
                maxLength={80}
                value={form.fallbackModel ?? ''}
                onChange={(event) => setForm({ ...form, fallbackModel: event.target.value })}
                className="font-mono"
              />
            )}
          </Field>
        ) : (
          <p className="self-end text-xs text-muted">{t('fallbackHint')}</p>
        )}
        <Field label={t('dailyLimit')} hint={t('dailyLimitHint')}>
          {(props) => (
            <Input
              {...props}
              type="number"
              min={1}
              max={200}
              value={form.dailyLimit}
              onChange={(event) => setForm({ ...form, dailyLimit: Number(event.target.value) })}
              className="font-mono"
            />
          )}
        </Field>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-bold text-foreground">{t('transfer')}</legend>
        <p className="-mt-0.5 text-xs text-muted">{t('transferHint')}</p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {form.divisions.map((d) => (
            <li key={d.code} className="flex items-center gap-3 rounded-xl border bg-background px-4 py-2.5">
              <SpringCheckbox
                label={t('transferOf', { name: d.name })}
                checked={d.externalTransfer}
                onCheckedChange={(on) =>
                  setForm({
                    ...form,
                    divisions: form.divisions.map((x) =>
                      x.code === d.code ? { ...x, externalTransfer: on } : x,
                    ),
                  })
                }
              />
              <span className="text-sm font-bold">{d.name}</span>
              <span className="ml-auto text-xs text-muted">
                {d.externalTransfer ? t('allowed') : t('blocked')}
              </span>
            </li>
          ))}
        </ul>
      </fieldset>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex justify-end">
        <div className="w-36">
          <LoadingButton type="submit" state={state} successLabel={t('saved')}>
            {t('save')}
          </LoadingButton>
        </div>
      </div>
    </form>
  )
}
