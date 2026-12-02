'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { SlidingMark } from '@/shared/ui/motion/sliding-mark'
import { MetricsView } from './metrics-view'
import { SettingsForm } from './settings-form'

const TABS = ['settings', 'metrics'] as const

export function AdminAiTabs({ settings }: { settings: Schemas['AiSettingsDto'] }) {
  const t = useTranslations('advisor.settings.tabs')
  const [tab, setTab] = useState<(typeof TABS)[number]>('settings')
  return (
    <div className="flex flex-col gap-6">
      <div
        role="radiogroup"
        aria-label={t('label')}
        className="relative flex self-start rounded-full border bg-surface p-1"
      >
        <SlidingMark
          selector='[aria-checked="true"]'
          watch={tab}
          className="rounded-full bg-action shadow-sm"
        />
        {TABS.map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              'relative z-10 h-8 rounded-full px-4 text-sm font-bold whitespace-nowrap transition-colors duration-300',
              tab === value ? 'text-white' : 'text-muted hover:text-foreground',
            )}
          >
            {t(value)}
          </button>
        ))}
      </div>
      {tab === 'settings' ? <SettingsForm initial={settings} /> : <MetricsView />}
    </div>
  )
}
