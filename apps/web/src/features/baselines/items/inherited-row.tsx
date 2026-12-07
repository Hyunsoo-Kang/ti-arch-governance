'use client'

import { useTranslations } from 'next-intl'
import { Button } from '@/shared/ui/button'
import { LevelBadge } from '@/shared/ui/level-badge'
import type { ItemView } from './draft-item'

/** 상속 항목은 고칠 수 없고 "재정의"로 같은 기술 항목을 미리 채워 더한다 */
export function InheritedRow({
  item,
  disabled,
  onOverride,
}: {
  item: ItemView
  disabled: boolean
  onOverride: () => void
}) {
  const t = useTranslations('baselines.editor.items')
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-[13px] text-muted md:grid md:grid-cols-[minmax(0,1fr)_7rem_7.5rem_auto]">
      <span className="min-w-0 truncate font-medium text-foreground/80">{item.technology.name}</span>
      <span className="tabular-nums">{item.versionLabel}</span>
      <span>
        <LevelBadge level={item.level} />
      </span>
      <Button
        type="button"
        variant="ghost"
        size="toolbar"
        className="ml-auto justify-self-end"
        aria-label={`${t('override')}: ${item.technology.name} ${item.versionLabel}`}
        disabled={disabled}
        onClick={onOverride}
      >
        {t('override')}
      </Button>
    </li>
  )
}
