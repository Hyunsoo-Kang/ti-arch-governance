'use client'

import { useTranslations } from 'next-intl'
import { useMemo } from 'react'
import type { AgentStepsLabels } from '@/shared/ui/agent-steps/agent-steps-format'
import type { ChatAnswerLabels } from './chat-answer'
import type { StepLabelText } from '@/shared/ui/agent-steps/step-label'

/** 채팅 부품들이 받는 문구 묶음(ko.json `chat`) */
export function useChatLabels() {
  const t = useTranslations('chat')
  return useMemo(() => {
    const steps: AgentStepsLabels = {
      preparing: t('steps.preparing'),
      workedFor: (d) => t('steps.workedFor', { d }),
      done: t('steps.done'),
      stoppedAt: (label) => t('steps.stoppedAt', { label }),
      stepCount: (n) => t('steps.stepCount', { n }),
      toggle: t('steps.toggle'),
    }
    const step: StepLabelText = {
      search: (q) => t('step.search', { q }),
      searchAll: t('step.searchAll'),
      getArtifact: (c) => t('step.getArtifact', { c }),
      getProject: (div, code) => t('step.getProject', { div, code }),
      getSystem: (name) => t('step.getSystem', { name }),
      checkTechnologies: (names) => t('step.checkTechnologies', { names }),
      getAdvice: t('step.getAdvice'),
      more: (n) => t('step.more', { n }),
    }
    const answer: ChatAnswerLabels = {
      ungrounded: t('answer.ungrounded'),
      opinion: t('answer.opinion'),
      superseded: (n) => t('answer.superseded', { n }),
      verdict: (v) => (t.has(`answer.verdict.${v}`) ? t(`answer.verdict.${v}`) : v),
      baselineFacts: t('answer.baselineFacts'),
      successors: (names) => t('answer.successors', { names }),
      removed: (n) => t('answer.removed', { n }),
      verifiedRate: (verified, total) => t('answer.verifiedRate', { verified, total }),
      support: (weak, check) => t('answer.support', { weak, check }),
      stopped: t('answer.stopped'),
    }
    const reply = {
      thinking: t('answer.thinking'),
      checking: t('answer.checking'),
      opinion: t('answer.opinion'),
    }
    return { t, steps, step, answer, reply }
  }, [t])
}

export type ChatLabels = ReturnType<typeof useChatLabels>
