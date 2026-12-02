'use client'

import type { ComponentProps } from 'react'
import { AiCheckPanel } from '@/features/advisor/ai-check-panel'
import { ReviewEditor } from '@/features/reviews/review-editor'

/** 리뷰 편집기에 AI 점검 패널(007 US4)을 끼운다 */
export function ReviewEditorWithAi({
  aiEnabled,
  ...props
}: Omit<ComponentProps<typeof ReviewEditor>, 'aiCheck'> & { aiEnabled: boolean }) {
  return <ReviewEditor {...props} {...(aiEnabled ? { aiCheck: (ctx) => <AiCheckPanel {...ctx} /> } : {})} />
}
