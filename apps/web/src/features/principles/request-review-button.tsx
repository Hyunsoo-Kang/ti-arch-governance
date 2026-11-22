'use client'

import type { Schemas } from '@tig/api-client'
import { Send } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Button } from '@/shared/ui/button'
import { ReviewerPicker } from './request-review-dialog'

export function RequestReviewButton({
  version,
  divisionNames,
  beforeOpen,
  onDone,
  className,
}: {
  version: Schemas['PrincipleVersionDto']
  divisionNames: Record<string, string>
  beforeOpen?: () => Promise<unknown>
  onDone?: (next: Schemas['PrincipleVersionDto']) => void
  className?: string
}) {
  const t = useTranslations('principles.review.request')
  const router = useRouter()
  return (
    <ReviewerPicker
      version={version}
      divisionNames={divisionNames}
      mode="request"
      beforeOpen={beforeOpen}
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
