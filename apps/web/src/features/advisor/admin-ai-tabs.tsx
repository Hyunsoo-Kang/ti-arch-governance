'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { SegmentedControl } from '@/shared/ui/motion/segmented-control'
import { MetricsView } from './metrics-view'
import { SettingsForm } from './settings-form'

const TABS = ['settings', 'metrics'] as const

export function AdminAiTabs({ settings }: { settings: Schemas['AiSettingsDto'] }) {
  const t = useTranslations('advisor.settings.tabs')
  const [tab, setTab] = useState<(typeof TABS)[number]>('settings')
  return (
    <div className="flex flex-col gap-6">
      <SegmentedControl
        label={t('label')}
        value={tab}
        options={TABS.map((value) => ({ value, label: t(value) }))}
        onChange={setTab}
      />
      {tab === 'settings' ? <SettingsForm initial={settings} /> : <MetricsView />}
    </div>
  )
}
