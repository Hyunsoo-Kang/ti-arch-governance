'use client'

import type { ComponentProps } from 'react'
import { AiCheckPanel } from '@/features/advisor/ai-check-panel'
import { ReviewEditor } from '@/features/reviews/editor/review-editor'

/** feature 간 직접 import를 피해 app 계층에서 AI 점검 패널을 끼운다 */
export function ReviewEditorWithAi({
  aiEnabled,
  ...props
}: Omit<ComponentProps<typeof ReviewEditor>, 'aiCheck'> & { aiEnabled: boolean }) {
  return <ReviewEditor {...props} {...(aiEnabled ? { aiCheck: (ctx) => <AiCheckPanel {...ctx} /> } : {})} />
}
