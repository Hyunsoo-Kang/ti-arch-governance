'use client'

import { Send } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Button } from '@/shared/ui/button'
import type { BaselineConflict } from './baseline-exception-panel'
import { ReviewerPicker } from './request-review-dialog'
import type { ReviewArea, ReviewableVersion } from './review-area'

export function RequestReviewButton<V extends ReviewableVersion>({
  area = 'principles',
  version,
  divisionNames,
  beforeOpen,
  onDone,
  className,
  exception,
  onInvalid,
}: {
  onInvalid?: (errors: { field: string; message: string }[]) => void
  area?: ReviewArea
  exception?: BaselineConflict[]
  version: V
  divisionNames: Record<string, string>
  beforeOpen?: () => Promise<unknown>
  onDone?: (next: V) => void
  className?: string
}) {
  const t = useTranslations(`${area}.review.request`)
  const router = useRouter()
  return (
    <ReviewerPicker
      area={area}
      version={version}
      divisionNames={divisionNames}
      mode="request"
      beforeOpen={beforeOpen}
      exception={exception}
      onInvalid={onInvalid}
      onDone={(next) => (onDone ? onDone(next) : router.refresh())}
      trigger={
        <Button type="button" size="sm" className={className}>
          <Send aria-hidden className="size-4" />
          {t('open')}
        </Button>
      }
    />
  )
}
