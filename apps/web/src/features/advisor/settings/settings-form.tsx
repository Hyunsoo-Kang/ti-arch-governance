'use client'

import {
  CircleSlash,
  Cpu,
  Gauge,
  KeyRound,
  LayoutTemplate,
  MessageSquareText,
  Scale,
  ShieldCheck,
  Sparkles,
  Waypoints,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import type { LoadingState } from '@/shared/ui/motion/loading-button'
import { AI_LIMIT_MAX, SAVE_SUCCESS_MS } from '../advisor-constants'
import { AiStatusStrip } from '../ai-status-strip'
import { kstDay } from '../metrics-format'
import { useAiMetrics } from '../queries'
import { LimitRow } from './limit-row'
import { ModelFields } from './model-fields'
import { ChangeChips, SaveBar } from './save-bar'
import { diffSettings, toSettingsBody } from './settings-diff'
import { JUDGE_FLAGS, type Settings } from './settings-options'
import { SettingsSection } from './settings-section'
import { SwitchRow } from './switch-row'
import { TransferTable } from './transfer-table'

type Patch = Partial<Settings> | ((form: Settings) => Partial<Settings>)

/** AI 설정(US7, FR-023): 사용 여부·제공자·모델·하루 한도·판정·부문별 외부 전송 */
export function SettingsForm({
  initial,
  actionsSlot = null,
}: {
  initial: Settings
  /** 저장·되돌리기를 그릴 자리(탭 줄 오른쪽 끝). 없으면 폼 위에 그린다 */
  actionsSlot?: HTMLElement | null
}) {
  const formId = useId()
  const t = useTranslations('advisor.settings')
  const problem = useProblemMessage()
  const router = useRouter()
  const [settings, setSettings] = useState(initial)
  const [form, setForm] = useState(initial)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const today = useAiMetrics(kstDay(0), kstDay(0)).data
  // 연달아 바꿔도 앞의 변경을 잃지 않게 늘 최신 값에 덧붙인다
  const patch = (p: Patch) => setForm((f) => ({ ...f, ...(typeof p === 'function' ? p(f) : p) }))
  const changes = diffSettings(settings, form)

  async function save() {
    setState('loading')
    setError(null)
    try {
      const saved = await unwrap(
        api.PUT('/api/v1/admin/ai/settings', {
          params: { header: { 'If-Match': settings.etag } },
          body: toSettingsBody(form),
        }),
      )
      setSettings(saved)
      setForm(saved)
      setState('success')
      window.setTimeout(() => setState('idle'), SAVE_SUCCESS_MS)
      router.refresh()
    } catch (cause) {
      setState('idle')
      setError(cause instanceof ApiError && cause.code === 'conflict' ? t('conflict') : problem(cause))
    }
  }

  const actions = (
    <SaveBar
      formId={formId}
      changed={changes.length}
      state={state}
      onReset={() => {
        setForm(settings)
        setError(null)
      }}
    />
  )

  return (
    <div className="flex flex-col gap-6">
      {actionsSlot ? createPortal(actions, actionsSlot) : actions}
      <AiStatusStrip settings={settings} />

      <form
        id={formId}
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        {error ? <Alert tone="error">{error}</Alert> : null}
        <ChangeChips changes={changes} />

        <div className="overflow-hidden rounded-2xl border bg-surface shadow-card">
          <SettingsSection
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
          </SettingsSection>

          <SettingsSection
            index="02"
            icon={<Cpu />}
            title={t('sections.model')}
            hint={t('sectionHint.model')}
          >
            <ModelFields form={form} configured={settings.configuredProviders} onChange={patch} />
          </SettingsSection>

          <SettingsSection
            index="03"
            icon={<Gauge />}
            title={t('sections.limit')}
            hint={t('sectionHint.limit')}
          >
            <div className="flex flex-col gap-2">
              <LimitRow
                icon={<Waypoints className="size-4" />}
                label={t('dailyLimit')}
                hint={t('dailyLimitHint')}
                value={form.dailyLimit}
                saved={settings.dailyLimit}
                max={AI_LIMIT_MAX.advice}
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
                max={AI_LIMIT_MAX.chat}
                usage={today ? t('todayOrgChat', { n: today.chat.turns }) : null}
                decreaseLabel={t('chatDecrease')}
                increaseLabel={t('chatIncrease')}
                onChange={(chatDailyLimit) => patch({ chatDailyLimit })}
              />
            </div>
          </SettingsSection>

          <SettingsSection
            index="04"
            icon={<Scale />}
            title={t('sections.judge')}
            hint={t('sectionHint.judge')}
          >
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
          </SettingsSection>

          <SettingsSection
            index="05"
            icon={<ShieldCheck />}
            title={t('sections.transfer')}
            hint={t('sectionHint.transfer')}
            last
          >
            <TransferTable
              divisions={form.divisions}
              onToggle={(code, next) =>
                patch((f) => ({
                  divisions: f.divisions.map((x) => (x.code === code ? { ...x, externalTransfer: next } : x)),
                }))
              }
            />
          </SettingsSection>
        </div>
      </form>
    </div>
  )
}
