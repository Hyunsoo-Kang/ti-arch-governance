'use client'

import { AlertTriangle, Lock } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { SaveIndicator as SharedSaveIndicator } from '@/shared/review/save-indicator'
import type { SaveState } from '@/shared/review/use-autosave'

export function SaveIndicator({ state, pending }: { state: SaveState; pending: number }) {
  const t = useTranslations('compliance.editor.save')
  return (
    <span className="inline-flex items-center gap-3">
      <SharedSaveIndicator area="compliance" state={state} />
      {pending > 0 ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-st-needs/12 px-2 py-0.5 text-xs font-bold text-st-needs">
          <AlertTriangle aria-hidden className="size-3" />
          {t('pending', { count: pending })}
        </span>
      ) : null}
    </span>
  )
}

export function EditorBar({ citation, children }: { citation: string; children: ReactNode }) {
  return (
    <div className="sticky top-16 z-20 flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-background/90 py-3 backdrop-blur">
      <span className="font-mono text-sm font-bold text-brand">{citation}</span>
      {children}
    </div>
  )
}

export function LockedNotice({
  title,
  body,
  children,
}: {
  title: string
  body: string
  children?: ReactNode
}) {
  return (
    <div role="note" className="m-wipe-down flex items-start gap-3 rounded-2xl border bg-surface p-5">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-brand">
        <Lock aria-hidden className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-sm font-black text-brand">{title}</p>
        <p className="text-sm leading-relaxed text-muted">{body}</p>
        {children}
      </div>
    </div>
  )
}
