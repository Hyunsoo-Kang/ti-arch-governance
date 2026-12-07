'use client'

import { Check } from 'lucide-react'
import { useTranslations } from 'next-intl'

/** 인증을 마치고 첫 화면을 불러오는 동안 폼 자리에 보인다 */
export function EnteringPanel({ title }: { title: string }) {
  const t = useTranslations('auth')
  return (
    <div
      role="status"
      aria-live="polite"
      className="m-row-expand flex flex-col items-center gap-5 py-8 text-center"
    >
      <span className="relative grid size-16 place-items-center">
        <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
        <span className="relative grid size-16 place-items-center rounded-full bg-primary text-white shadow-card">
          <Check aria-hidden className="m-check-pop size-7" strokeWidth={3} />
        </span>
      </span>
      <div className="grid gap-1.5">
        <p className="text-lg font-black text-brand">{title}</p>
        <p className="text-sm text-muted">{t('entering')}</p>
      </div>
      <span aria-hidden className="relative h-1 w-48 overflow-hidden rounded-full bg-surface-2">
        <span className="m-progress absolute inset-y-0 left-0 w-1/2 rounded-full bg-primary" />
      </span>
    </div>
  )
}
