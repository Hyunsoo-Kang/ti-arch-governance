'use client'

import type { Schemas } from '@tig/api-client'
import {
  CircleCheck,
  CircleSlash,
  Compass,
  CornerDownRight,
  Cpu,
  Gauge,
  KeyRound,
  LayoutTemplate,
  ListChecks,
  Quote,
  Scale,
  MessageSquareText,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  Undo2,
  Waypoints,
  type LucideIcon,
} from 'lucide-react'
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
import { ToggleSwitch } from '@/shared/ui/motion/toggle-switch'
import { kstDay, useAiMetrics } from './ai-admin-shared'
import { AiStatusStrip } from './ai-status-strip'
import { ProviderOptions } from './provider-options'

type Settings = Schemas['AiSettingsDto']
type Provider = Settings['primaryProvider']
const NONE = '__none__'
const PROVIDERS = ['anthropic', 'google'] as const
const MARK: Record<Provider, string> = { anthropic: 'C', google: 'G' }
type JudgeFlag = 'judgeClaims' | 'judgeScope' | 'judgeAdrCheck' | 'judgeCompliance'
const JUDGE_FLAGS: { key: JudgeFlag; icon: LucideIcon }[] = [
  { key: 'judgeClaims', icon: Quote },
  { key: 'judgeScope', icon: Compass },
  { key: 'judgeAdrCheck', icon: ListChecks },
  { key: 'judgeCompliance', icon: CircleCheck },
]

/** AI 설정(US7, FR-023): 사용 여부·제공자·모델·하루 한도·부문별 외부 전송 */
export function SettingsForm({ initial }: { initial: Settings }) {
  const t = useTranslations('advisor.settings')
  const problem = useProblemMessage()
  const router = useRouter()
  const [settings, setSettings] = useState(initial)
  const [form, setForm] = useState(initial)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const today = useAiMetrics(kstDay(0), kstDay(0)).data
  // 연달아 바꿔도 앞의 변경을 잃지 않게 늘 최신 값에 덧붙인다
  const patch = (p: Partial<Settings>) => setForm((f) => ({ ...f, ...p }))
  const keyed = (p: Provider) => settings.configuredProviders.includes(p)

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
            judgeClaims: form.judgeClaims,
            judgeScope: form.judgeScope,
            judgeAdrCheck: form.judgeAdrCheck,
            judgeCompliance: form.judgeCompliance,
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

  // 바뀐 항목: 개수와 저장 바의 전후 요약에 함께 쓴다
  const onOff = (v: boolean) => (v ? t('diff.on') : t('diff.off'))
  const providerName = (p: Provider | null | undefined) => (p ? t(`provider.${p}`) : t('noFallback'))
  const text = (v: string | null | undefined) => v || t('diff.empty')
  const diffs = [
    form.enabled !== settings.enabled && [t('enabled'), onOff(settings.enabled), onOff(form.enabled)],
    form.layoutEnabled !== settings.layoutEnabled && [
      t('layoutEnabled'),
      onOff(settings.layoutEnabled),
      onOff(form.layoutEnabled),
    ],
    ...JUDGE_FLAGS.map(
      ({ key }) => form[key] !== settings[key] && [t(`judge.${key}`), onOff(settings[key]), onOff(form[key])],
    ),
    form.primaryProvider !== settings.primaryProvider && [
      t('primaryProvider'),
      providerName(settings.primaryProvider),
      providerName(form.primaryProvider),
    ],
    form.primaryModel !== settings.primaryModel && [
      t('primaryModel'),
      text(settings.primaryModel),
      text(form.primaryModel),
    ],
    (form.fallbackProvider ?? null) !== (settings.fallbackProvider ?? null) && [
      t('fallbackProvider'),
      providerName(settings.fallbackProvider),
      providerName(form.fallbackProvider),
    ],
    (form.fallbackModel ?? '') !== (settings.fallbackModel ?? '') && [
      t('fallbackModel'),
      text(settings.fallbackModel),
      text(form.fallbackModel),
    ],
    form.dailyLimit !== settings.dailyLimit && [
      t('dailyLimit'),
      String(settings.dailyLimit),
      String(form.dailyLimit),
    ],
    form.chatDailyLimit !== settings.chatDailyLimit && [
      t('chatDailyLimit'),
      String(settings.chatDailyLimit),
      String(form.chatDailyLimit),
    ],
    ...form.divisions.map((d) => {
      const before = settings.divisions.find((x) => x.code === d.code)?.externalTransfer
      return (
        d.externalTransfer !== before && [
          d.name,
          before ? t('allowed') : t('blocked'),
          d.externalTransfer ? t('allowed') : t('blocked'),
        ]
      )
    }),
  ].filter((x): x is [string, string, string] => Array.isArray(x))
  const changed = diffs.length
  const dirty = changed > 0 || error !== null || state !== 'idle'
  const allowed = form.divisions.filter((d) => d.externalTransfer).length

  return (
    <div className="flex flex-col gap-6">
      <AiStatusStrip settings={settings} />

      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <div className="overflow-hidden rounded-2xl border bg-surface shadow-card">
          <Section
            index="01"
            icon={<Sparkles />}
            title={t('sections.feature')}
            hint={t('sectionHint.feature')}
          >
            <div className="flex flex-col gap-2">
              <SwitchRow
                icon={<Sparkles className="size-4" />}
                label={t('enabled')}
                hint={t('enabledHint')}
                checked={form.enabled}
                onChange={(enabled) => patch({ enabled })}
              />
              <SwitchRow
                icon={<LayoutTemplate className="size-4" />}
                label={t('layoutEnabled')}
                hint={t('layoutEnabledHint')}
                checked={form.layoutEnabled}
                onChange={(layoutEnabled) => patch({ layoutEnabled })}
              />
            </div>
          </Section>

          <Section index="02" icon={<Cpu />} title={t('sections.model')} hint={t('sectionHint.model')}>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-bold text-muted">{t('primaryProvider')}</span>
                <ProviderOptions
                  label={t('primaryProvider')}
                  value={form.primaryProvider}
                  options={PROVIDERS.map((p) => ({
                    value: p,
                    label: t(`provider.${p}`),
                    mark: MARK[p],
                    keyed: keyed(p),
                  }))}
                  onChange={(primaryProvider) =>
                    setForm((f) => ({
                      ...f,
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
                    maxLength={80}
                    value={form.primaryModel}
                    onChange={(event) => patch({ primaryModel: event.target.value })}
                    className="font-mono"
                  />
                )}
              </Field>

              {/* 기본 → 대체로 이어지는 경로 */}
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
                    value={form.fallbackProvider ?? NONE}
                    options={[
                      { value: NONE, label: t('noFallback') },
                      ...PROVIDERS.filter((p) => p !== form.primaryProvider).map((p) => ({
                        value: p,
                        label: t(`provider.${p}`),
                        mark: MARK[p],
                        keyed: keyed(p),
                      })),
                    ]}
                    onChange={(value) => patch({ fallbackProvider: value === NONE ? null : value })}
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
                          onChange={(event) => patch({ fallbackModel: event.target.value })}
                          className="font-mono"
                        />
                      )}
                    </Field>
                  </div>
                ) : null}
              </div>
            </div>
          </Section>

          <Section index="03" icon={<Gauge />} title={t('sections.limit')} hint={t('sectionHint.limit')}>
            <div className="flex flex-col gap-2">
              <LimitRow
                icon={<Waypoints className="size-4" />}
                label={t('dailyLimit')}
                hint={t('dailyLimitHint')}
                value={form.dailyLimit}
                saved={settings.dailyLimit}
                max={200}
                usage={today ? t('todayOrg', { n: today.requests }) : null}
                decreaseLabel={t('decrease')}
                increaseLabel={t('increase')}
                onChange={(dailyLimit) => patch({ dailyLimit })}
              />
              <LimitRow
                icon={<MessageSquareText className="size-4" />}
                label={t('chatDailyLimit')}
                hint={t('chatDailyLimitHint')}
                value={form.chatDailyLimit}
                saved={settings.chatDailyLimit}
                max={500}
                usage={today ? t('todayOrgChat', { n: today.chat.turns }) : null}
                decreaseLabel={t('chatDecrease')}
                increaseLabel={t('chatIncrease')}
                onChange={(chatDailyLimit) => patch({ chatDailyLimit })}
              />
            </div>
          </Section>

          <Section index="04" icon={<Scale />} title={t('sections.judge')} hint={t('sectionHint.judge')}>
            <div className="flex flex-col gap-3">
              <span
                className={cn(
                  'inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold',
                  settings.judgeAvailable ? 'bg-st-accepted/12 text-st-accepted' : 'bg-surface-2 text-muted',
                )}
              >
                {settings.judgeAvailable ? (
                  <KeyRound aria-hidden className="size-3.5" />
                ) : (
                  <CircleSlash aria-hidden className="size-3.5" />
                )}
                {settings.judgeAvailable ? t('judge.keyOk') : t('judge.keyMissing')}
              </span>
              <div className="flex flex-col gap-2">
                {JUDGE_FLAGS.map(({ key, icon: Icon }) => (
                  <SwitchRow
                    key={key}
                    icon={<Icon className="size-4" />}
                    label={t(`judge.${key}`)}
                    hint={t(`judge.${key}Hint`)}
                    checked={form[key]}
                    onChange={(next) => patch({ [key]: next })}
                  />
                ))}
              </div>
            </div>
          </Section>

          <Section
            index="05"
            icon={<ShieldCheck />}
            title={t('sections.transfer')}
            hint={t('sectionHint.transfer')}
            last
          >
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-bold text-foreground tabular-nums">
                  {t('transferSummary', { on: allowed, total: form.divisions.length })}
                </span>
                <span aria-hidden className="flex flex-1 gap-1">
                  {form.divisions.map((d) => (
                    <span
                      key={d.code}
                      className={cn(
                        'h-1.5 min-w-4 flex-1 rounded-full transition-colors duration-500',
                        d.externalTransfer ? 'bg-st-accepted' : 'bg-surface-2',
                      )}
                    />
                  ))}
                </span>
              </div>
              <table className="w-full border-separate border-spacing-y-1.5 text-sm">
                <thead className="sr-only sm:not-sr-only">
                  <tr className="text-left text-[11px] font-bold text-muted">
                    <th scope="col" className="px-3 pb-0.5 font-bold">
                      {t('transferColumns.division')}
                    </th>
                    <th scope="col" className="px-3 pb-0.5 font-bold">
                      {t('transferColumns.state')}
                    </th>
                    <th scope="col" className="px-3 pb-0.5 text-right font-bold">
                      {t('transferColumns.toggle')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {form.divisions.map((d) => {
                    const on = d.externalTransfer
                    const cell = cn(
                      'py-2.5 transition-colors duration-500',
                      on
                        ? 'bg-st-accepted/8'
                        : 'bg-background bg-[repeating-linear-gradient(135deg,var(--surface-2)_0_6px,transparent_6px_12px)] bg-fixed',
                    )
                    return (
                      <tr key={d.code}>
                        <th scope="row" className={cn(cell, 'rounded-l-xl pl-3 text-left font-normal')}>
                          <span className="flex items-center gap-2.5">
                            <span className="rounded-md bg-background px-1.5 py-0.5 font-mono text-[11px] font-bold text-muted ring-1 ring-border">
                              {d.code}
                            </span>
                            <span className="font-bold text-foreground">{d.name}</span>
                          </span>
                        </th>
                        <td className={cn(cell, 'px-3')}>
                          <span
                            key={String(on)}
                            className={cn('m-word text-xs font-bold', on ? 'text-st-accepted' : 'text-muted')}
                          >
                            <span className="flex items-center gap-1.5">
                              {on ? (
                                <ShieldCheck aria-hidden className="size-4 shrink-0" />
                              ) : (
                                <ShieldOff aria-hidden className="size-4 shrink-0" />
                              )}
                              <span>
                                {on ? t('allowed') : t('blocked')}
                                <span className="hidden font-normal text-muted md:inline">
                                  {' · '}
                                  {on ? t('allowedHint') : t('blockedHint')}
                                </span>
                              </span>
                            </span>
                          </span>
                        </td>
                        <td className={cn(cell, 'rounded-r-xl pr-3 text-right')}>
                          <ToggleSwitch
                            label={t('transferOf', { name: d.name })}
                            checked={on}
                            onCheckedChange={(next) =>
                              setForm((f) => ({
                                ...f,
                                divisions: f.divisions.map((x) =>
                                  x.code === d.code ? { ...x, externalTransfer: next } : x,
                                ),
                              }))
                            }
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Section>
        </div>

        {/* 저장 바: 카드와 같은 너비, 저장 단추는 오른쪽 끝. 오른쪽 아래 AI 메뉴 버튼과 겹치지 않게 바를 그 버튼 위 높이에 둔다(붙을 때 bottom-24, 폼 끝에서는 버튼 높이만큼만 아래 여백 mb-8) */}
        <div
          className={cn(
            'z-20 mb-8 flex w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border px-4 py-3 transition-[background-color,box-shadow] duration-300 sm:px-5',
            dirty ? 'sticky bottom-24 bg-surface/95 shadow-card backdrop-blur' : 'bg-surface',
          )}
        >
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {error ? (
              <Alert tone="error">{error}</Alert>
            ) : (
              <span
                key={changed}
                className={cn(
                  'm-word text-sm tabular-nums',
                  changed > 0 ? 'font-bold text-brand' : 'text-muted',
                )}
                aria-live="polite"
              >
                <span
                  aria-hidden
                  className={cn(
                    'mr-2 inline-block size-2 rounded-full align-middle',
                    changed > 0 ? 'bg-st-needs' : 'border-2 border-muted',
                  )}
                />
                {changed > 0 ? t('unsaved', { n: changed }) : t('clean')}
              </span>
            )}
            {changed > 0 ? (
              <ul aria-label={t('diff.label')} className="flex flex-wrap gap-1.5">
                {diffs.slice(0, 3).map(([label, from, to]) => (
                  <li
                    key={label}
                    className="m-rise max-w-full truncate rounded-md bg-surface-2 px-2 py-0.5 text-[11px] text-foreground"
                  >
                    {t('diff.entry', { label, from, to })}
                  </li>
                ))}
                {changed > 3 ? (
                  <li className="rounded-md px-1 py-0.5 text-[11px] font-bold text-muted">
                    {t('diff.more', { n: changed - 3 })}
                  </li>
                ) : null}
              </ul>
            ) : null}
          </div>
          <div className="ml-auto flex items-center gap-2">
            {changed > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setForm(settings)
                  setError(null)
                }}
                className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
              >
                <Undo2 aria-hidden className="size-4" />
                {t('reset')}
              </button>
            ) : null}
            <div className="w-28 sm:w-32">
              <LoadingButton type="submit" state={state} successLabel={t('saved')}>
                {t('save')}
              </LoadingButton>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}

/** 설정 묶음: 왼쪽에 번호·제목·설명, 오른쪽에 조절기. 묶음끼리는 얇은 줄로 나눈다 */
function Section({
  index,
  icon,
  title,
  hint,
  last = false,
  children,
}: {
  index: string
  icon: ReactNode
  title: string
  hint: string
  last?: boolean
  children: ReactNode
}) {
  return (
    <section
      className={cn(
        'grid gap-4 p-5 sm:p-6 lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)] lg:gap-10',
        !last && 'border-b',
      )}
    >
      <div className="flex gap-3 lg:flex-col lg:gap-2">
        <span className="flex shrink-0 items-start gap-2 lg:items-center">
          <span
            aria-hidden
            className="grid size-8 place-items-center rounded-lg bg-primary/10 text-link [&>svg]:size-4"
          >
            {icon}
          </span>
          <span aria-hidden className="hidden font-mono text-[11px] font-bold text-muted lg:inline">
            {index}
          </span>
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-black text-brand">{title}</h2>
          <p className="text-xs leading-relaxed text-muted">{hint}</p>
        </div>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

function SwitchRow({
  icon,
  label,
  hint,
  checked,
  onChange,
}: {
  icon: ReactNode
  label: string
  hint: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  const t = useTranslations('advisor.settings.status')
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-xl px-4 py-3.5 ring-1 transition-colors duration-500 sm:items-center',
        checked ? 'bg-primary/6 ring-primary/25' : 'bg-background ring-border',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg transition-colors duration-500 sm:mt-0',
          checked ? 'bg-primary text-white' : 'bg-surface-2 text-muted',
        )}
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-foreground">{label}</span>
          <span
            key={String(checked)}
            className={cn(
              'm-word rounded-full px-1.5 py-px text-[10px] font-bold',
              checked ? 'bg-st-accepted/12 text-st-accepted' : 'bg-surface-2 text-muted',
            )}
          >
            {checked ? t('on') : t('off')}
          </span>
        </span>
        <span className="text-xs leading-relaxed text-muted">{hint}</span>
      </span>
      <ToggleSwitch label={label} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

/** 한도 한 줄: 스테퍼 + 허용 범위 안에서 지금 값의 위치(저장된 값은 눈금으로)와 오늘 전사 사용량 */
function LimitRow({
  icon,
  label,
  hint,
  value,
  saved,
  max,
  usage,
  decreaseLabel,
  increaseLabel,
  onChange,
}: {
  icon: ReactNode
  label: string
  hint: string
  value: number
  saved: number
  max: number
  usage: string | null
  decreaseLabel: string
  increaseLabel: string
  onChange: (value: number) => void
}) {
  const t = useTranslations('advisor.settings')
  const at = (n: number) => `${((n - 1) / (max - 1)) * 100}%`
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-background px-4 py-3.5 ring-1 ring-border">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden
            className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-muted"
          >
            {icon}
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm font-bold text-foreground">{label}</span>
            <span className="text-xs text-muted">{hint}</span>
          </span>
        </span>
        <NumberStepper
          label={label}
          value={value}
          min={1}
          max={max}
          unit={t('perDay')}
          decreaseLabel={decreaseLabel}
          increaseLabel={increaseLabel}
          onChange={onChange}
        />
      </div>
      <div aria-hidden className="relative h-1.5 rounded-full bg-surface-2">
        <span
          className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-500 ease-out"
          style={{ width: at(value) }}
        />
        {saved !== value ? (
          <span
            className="absolute top-1/2 h-3.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground/60"
            style={{ left: at(saved) }}
          />
        ) : null}
      </div>
      <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-[11px] text-muted tabular-nums">
        <span>
          {t('range', { min: 1, max })}
          {saved !== value ? ` · ${t('savedAt', { n: saved })}` : ''}
        </span>
        {usage ? <span className="font-bold text-foreground">{usage}</span> : null}
      </div>
    </div>
  )
}
