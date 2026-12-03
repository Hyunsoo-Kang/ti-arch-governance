'use client'

import { Undo2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import type { SettingsChange } from './settings-diff'
import type { Provider } from './settings-options'

const CHIPS_SHOWN = 3

export function SaveBar({
  formId,
  changed,
  state,
  onReset,
}: {
  formId: string
  changed: number
  state: LoadingState
  onReset: () => void
}) {
  const t = useTranslations('advisor.settings')
  return (
    <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
      <span
        key={changed}
        className={cn('m-word text-sm tabular-nums', changed > 0 ? 'font-bold text-brand' : 'text-muted')}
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
      {changed > 0 ? (
        <button
          type="button"
          onClick={onReset}
          className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
        >
          <Undo2 aria-hidden className="size-4" />
          {t('reset')}
        </button>
      ) : null}
      <div className="w-28 sm:w-32">
        <LoadingButton type="submit" form={formId} state={state} successLabel={t('saved')}>
          {t('save')}
        </LoadingButton>
      </div>
    </div>
  )
}

function useChangeText() {
  const t = useTranslations('advisor.settings')
  const onOff = (v: boolean) => (v ? t('diff.on') : t('diff.off'))
  const provider = (p: Provider | null) => (p ? t(`provider.${p}`) : t('noFallback'))
  const text = (v: string | null) => v || t('diff.empty')
  const transfer = (v: boolean) => (v ? t('allowed') : t('blocked'))
  return (change: SettingsChange): { label: string; from: string; to: string } => {
    switch (change.kind) {
      case 'toggle':
        return {
          label:
            change.field === 'enabled' || change.field === 'layoutEnabled'
              ? t(change.field)
              : t(`judge.${change.field}`),
          from: onOff(change.before),
          to: onOff(change.after),
        }
      case 'provider':
        return { label: t(change.field), from: provider(change.before), to: provider(change.after) }
      case 'model':
        return { label: t(change.field), from: text(change.before), to: text(change.after) }
      case 'limit':
        return { label: t(change.field), from: String(change.before), to: String(change.after) }
      case 'transfer':
        return { label: change.name, from: transfer(change.before), to: transfer(change.after) }
      default: {
        const unknown: never = change
        return unknown
      }
    }
  }
}

export function ChangeChips({ changes }: { changes: SettingsChange[] }) {
  const t = useTranslations('advisor.settings')
  const describe = useChangeText()
  if (changes.length === 0) return null
  return (
    <ul aria-label={t('diff.label')} className="flex flex-wrap gap-1.5">
      {changes.slice(0, CHIPS_SHOWN).map((change) => {
        const { label, from, to } = describe(change)
        return (
          <li
            key={label}
            className="m-rise max-w-full truncate rounded-md bg-surface-2 px-2 py-0.5 text-[11px] text-foreground"
          >
            {t('diff.entry', { label, from, to })}
          </li>
        )
      })}
      {changes.length > CHIPS_SHOWN ? (
        <li className="rounded-md px-1 py-0.5 text-[11px] font-bold text-muted">
          {t('diff.more', { n: changes.length - CHIPS_SHOWN })}
        </li>
      ) : null}
    </ul>
  )
}
