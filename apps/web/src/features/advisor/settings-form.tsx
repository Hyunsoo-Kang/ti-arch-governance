'use client'

import type { Schemas } from '@tig/api-client'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { type ReactNode, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Alert, Field, Input } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { NumberStepper } from '@/shared/ui/motion/number-stepper'
import { SegmentedControl } from '@/shared/ui/motion/segmented-control'
import { ToggleSwitch } from '@/shared/ui/motion/toggle-switch'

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
            chatDailyLimit: form.chatDailyLimit,
            layoutEnabled: form.layoutEnabled,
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

  const changed = [
    form.enabled !== settings.enabled,
    form.primaryProvider !== settings.primaryProvider,
    form.primaryModel !== settings.primaryModel,
    (form.fallbackProvider ?? null) !== (settings.fallbackProvider ?? null),
    (form.fallbackModel ?? '') !== (settings.fallbackModel ?? ''),
    form.dailyLimit !== settings.dailyLimit,
    form.chatDailyLimit !== settings.chatDailyLimit,
    form.layoutEnabled !== settings.layoutEnabled,
    ...form.divisions.map(
      (d) => d.externalTransfer !== settings.divisions.find((x) => x.code === d.code)?.externalTransfer,
    ),
  ].filter(Boolean).length
  const allowed = form.divisions.filter((d) => d.externalTransfer).length
  const providerLabel = (p: (typeof providers)[number]) =>
    p.disabled ? `${p.label} · ${t('providerUnconfigured')}` : p.label

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Section
          className="xl:col-span-2 xl:grid-cols-[160px_minmax(0,1fr)] xl:gap-6"
          title={t('sections.feature')}
        >
          <div
            className={cn(
              'flex items-center gap-4 rounded-xl border px-4 py-3.5 transition-colors duration-500',
              form.enabled ? 'border-primary/30 bg-primary/5' : 'bg-background',
            )}
          >
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-sm font-bold text-foreground">{t('enabled')}</span>
              <span className="text-xs leading-relaxed text-muted">{t('enabledHint')}</span>
            </span>
            <ToggleSwitch
              label={t('enabled')}
              checked={form.enabled}
              onCheckedChange={(enabled) => setForm({ ...form, enabled })}
            />
          </div>
          <div
            className={cn(
              'mt-2 flex items-center gap-4 rounded-xl border px-4 py-3.5 transition-colors duration-500',
              form.layoutEnabled ? 'border-primary/30 bg-primary/5' : 'bg-background',
            )}
          >
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-sm font-bold text-foreground">{t('layoutEnabled')}</span>
              <span className="text-xs leading-relaxed text-muted">{t('layoutEnabledHint')}</span>
            </span>
            <ToggleSwitch
              label={t('layoutEnabled')}
              checked={form.layoutEnabled}
              onCheckedChange={(layoutEnabled) => setForm({ ...form, layoutEnabled })}
            />
          </div>
        </Section>

        <Section title={t('sections.model')} hint={t('fallbackHint')}>
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-bold text-muted">{t('primaryProvider')}</span>
              <SegmentedControl
                label={t('primaryProvider')}
                value={form.primaryProvider}
                options={providers.map((p) => ({
                  value: p.value,
                  label: providerLabel(p),
                  disabled: p.disabled,
                }))}
                onChange={(primaryProvider) =>
                  setForm({
                    ...form,
                    primaryProvider,
                    ...(form.fallbackProvider === primaryProvider ? { fallbackProvider: null } : {}),
                  })
                }
              />
            </div>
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
            <div className="flex flex-col gap-2">
              <span className="text-xs font-bold text-muted">{t('fallbackProvider')}</span>
              <SegmentedControl
                label={t('fallbackProvider')}
                tone="soft"
                value={form.fallbackProvider ?? NONE}
                options={[
                  { value: NONE, label: t('noFallback') },
                  ...providers
                    .filter((p) => p.value !== form.primaryProvider)
                    .map((p) => ({ value: p.value, label: providerLabel(p), disabled: p.disabled })),
                ]}
                onChange={(value) => setForm({ ...form, fallbackProvider: value === NONE ? null : value })}
              />
            </div>
            {form.fallbackProvider ? (
              <div className="m-rise">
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
              </div>
            ) : null}
          </div>
        </Section>

        <div className="flex flex-col gap-4">
          <Section title={t('sections.limit')} hint={t('dailyLimitHint')}>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-background px-4 py-3">
              <span className="text-sm font-bold text-foreground">{t('dailyLimit')}</span>
              <NumberStepper
                label={t('dailyLimit')}
                value={form.dailyLimit}
                min={1}
                max={200}
                unit={t('perDay')}
                decreaseLabel={t('decrease')}
                increaseLabel={t('increase')}
                onChange={(dailyLimit) => setForm({ ...form, dailyLimit })}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-background px-4 py-3">
              <span className="flex flex-col">
                <span className="text-sm font-bold text-foreground">{t('chatDailyLimit')}</span>
                <span className="text-xs text-muted">{t('chatDailyLimitHint')}</span>
              </span>
              <NumberStepper
                label={t('chatDailyLimit')}
                value={form.chatDailyLimit}
                min={1}
                max={500}
                unit={t('perDay')}
                decreaseLabel={t('chatDecrease')}
                increaseLabel={t('chatIncrease')}
                onChange={(chatDailyLimit) => setForm({ ...form, chatDailyLimit })}
              />
            </div>
          </Section>

          <Section title={t('sections.transfer')} hint={t('transferHint')}>
            <div className="flex flex-col gap-2">
              <span className="text-xs text-muted tabular-nums">
                {t('transferSummary', { on: allowed, total: form.divisions.length })}
              </span>
              <ul className="divide-y overflow-hidden rounded-xl border bg-background">
                {form.divisions.map((d) => (
                  <li key={d.code} className="flex items-center gap-3 px-4 py-3">
                    <span
                      aria-hidden
                      className={cn(
                        'size-2 rounded-full transition-colors duration-500',
                        d.externalTransfer ? 'bg-st-accepted' : 'bg-muted/40',
                      )}
                    />
                    <span className="text-sm font-bold">{d.name}</span>
                    <span
                      key={String(d.externalTransfer)}
                      className={cn(
                        'm-word ml-auto text-xs',
                        d.externalTransfer ? 'text-st-accepted' : 'text-muted',
                      )}
                    >
                      {d.externalTransfer ? t('allowed') : t('blocked')}
                    </span>
                    <ToggleSwitch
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
                  </li>
                ))}
              </ul>
            </div>
          </Section>
        </div>
      </div>

      <div className="sticky bottom-4 z-20 flex flex-wrap items-center gap-3 rounded-2xl border bg-surface/90 px-5 py-3 shadow-card backdrop-blur">
        {error ? (
          <Alert tone="error">{error}</Alert>
        ) : (
          <span
            key={changed}
            className={cn('m-word text-sm tabular-nums', changed > 0 ? 'font-bold text-brand' : 'text-muted')}
            aria-live="polite"
          >
            {changed > 0 ? t('unsaved', { n: changed }) : t('clean')}
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {changed > 0 ? (
            <button
              type="button"
              onClick={() => {
                setForm(settings)
                setError(null)
              }}
              className="h-9 rounded-full px-4 text-sm font-bold text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              {t('reset')}
            </button>
          ) : null}
          <div className="w-32">
            <LoadingButton type="submit" state={state} successLabel={t('saved')}>
              {t('save')}
            </LoadingButton>
          </div>
        </div>
      </div>
    </form>
  )
}

/** 왼쪽 제목·설명, 오른쪽 조절기로 나뉜 설정 카드. 넓은 화면에서는 두 열로 놓인다 */
function Section({
  title,
  hint,
  className,
  children,
}: {
  title: string
  hint?: string
  className?: string
  children: ReactNode
}) {
  return (
    <section
      className={cn(
        'grid gap-4 rounded-2xl border bg-surface p-6 shadow-card md:grid-cols-[180px_minmax(0,1fr)] md:gap-6 xl:grid-cols-1 xl:gap-4',
        className,
      )}
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-sm font-black text-brand">{title}</h2>
        {hint ? <p className="text-xs leading-relaxed text-muted">{hint}</p> : null}
      </div>
      <div>{children}</div>
    </section>
  )
}
