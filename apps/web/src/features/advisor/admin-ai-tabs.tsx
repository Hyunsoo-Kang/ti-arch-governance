'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { SegmentedControl } from '@/shared/ui/motion/segmented-control'
import { MetricsView } from './metrics/metrics-view'
import { SettingsForm } from './settings/settings-form'

const TABS = ['settings', 'metrics'] as const

export function AdminAiTabs({ settings }: { settings: Schemas['AiSettingsDto'] }) {
  const t = useTranslations('advisor.settings.tabs')
  const [tab, setTab] = useState<(typeof TABS)[number]>('settings')
  // 설정 탭의 저장·되돌리기는 탭 줄 오른쪽 끝에 그린다(SettingsForm이 이 자리에 포털로 넣음)
  const [actions, setActions] = useState<HTMLDivElement | null>(null)
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <SegmentedControl
          label={t('label')}
          value={tab}
          options={TABS.map((value) => ({ value, label: t(value) }))}
          onChange={setTab}
        />
        <div ref={setActions} className="ml-auto flex min-w-0 items-center" />
      </div>
      {tab === 'settings' ? <SettingsForm initial={settings} actionsSlot={actions} /> : <MetricsView />}
    </div>
  )
}
