'use client'

import { LayoutTemplate } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { SegmentedControl } from '@/shared/ui/motion/segmented-control'
import { SURFACE_VIEWS, type SurfaceView } from '../surface/use-surface-view'

/** AI 배치 ↔ 기본 보기(009 US4). 기본 배치로 떨어진 화면은 전환 대신 "기본 보기" 표시와 사유 */
export function ViewBar({
  canToggle,
  view,
  onChange,
  note,
}: {
  canToggle: boolean
  view: SurfaceView
  onChange: (view: SurfaceView) => void
  note: string | null
}) {
  const t = useTranslations('advisor.surface')
  return (
    <div className="flex flex-wrap items-center gap-3">
      {canToggle ? (
        <SegmentedControl
          label={t('viewLabel')}
          size="sm"
          value={view}
          options={SURFACE_VIEWS.map((v) => ({
            value: v,
            label: t(`view.${v}`),
            caption: t(`viewCaption.${v}`),
          }))}
          onChange={onChange}
        />
      ) : (
        <>
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-surface px-3 py-1 text-xs font-bold text-muted">
            <LayoutTemplate aria-hidden className="size-3.5" />
            {t('basicBadge')}
          </span>
          {note ? <span className="text-xs text-muted">{note}</span> : null}
        </>
      )}
    </div>
  )
}
