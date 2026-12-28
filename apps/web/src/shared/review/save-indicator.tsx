'use client'

import { AlertTriangle, Check, CloudUpload, Loader2, type LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import type { SaveState } from './use-autosave'

const SAVE_ICON: Record<SaveState, LucideIcon> = {
  idle: Check,
  saved: Check,
  dirty: CloudUpload,
  saving: Loader2,
  error: AlertTriangle,
  conflict: AlertTriangle,
}

export type EditorArea = 'principles' | 'baselines' | 'adrs' | 'reviews' | 'compliance' | 'proposals'

export function SaveIndicator({ area, state }: { area: EditorArea; state: SaveState }) {
  const t = useTranslations(`${area}.editor.save`)
  const Icon = SAVE_ICON[state]
  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-bold',
        state === 'error' || state === 'conflict' ? 'text-danger' : 'text-muted',
      )}
    >
      <Icon aria-hidden className={cn('size-3.5', state === 'saving' && 'animate-spin')} />
      {t(state)}
    </span>
  )
}
