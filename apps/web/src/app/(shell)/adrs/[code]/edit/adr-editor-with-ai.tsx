'use client'

import type { ComponentProps } from 'react'
import { AdrEditor } from '@/features/adrs/adr-editor'
import { AiCheckPanel } from '@/features/advisor/ai-check-panel'

/** ADR 편집기에 AI 점검 패널(007 US4)을 끼운다. feature 간 직접 import를 피해 app 계층에서 묶는다 */
export function AdrEditorWithAi({
  aiEnabled,
  ...props
}: Omit<ComponentProps<typeof AdrEditor>, 'aiCheck'> & { aiEnabled: boolean }) {
  return <AdrEditor {...props} {...(aiEnabled ? { aiCheck: (ctx) => <AiCheckPanel {...ctx} /> } : {})} />
}
