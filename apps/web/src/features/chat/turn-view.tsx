'use client'

import { ThumbsDown, ThumbsUp } from 'lucide-react'
import { useMemo } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { type AgentStep, AgentSteps } from './agent-steps'
import { ChatAnswer } from './chat-answer'
import type { ChatLabels } from './chat-labels'
import { stepLabel } from './step-label'
import { StreamingReply } from './streaming-reply'
import type { ChatTurn, LiveTurn } from './use-chat-stream'

/** 질문 하나: 내 질문 말풍선 → 조사 단계 → 흐르는 답 또는 검증된 답 → 평가 */
export function TurnView({
  turn,
  labels,
  onFeedback,
}: {
  turn: LiveTurn
  labels: ChatLabels
  onFeedback: (turn: ChatTurn) => void
}) {
  const { t } = labels
  const steps = useMemo<AgentStep[]>(
    () =>
      turn.steps.map((s) => ({
        id: String(s.seq),
        label: stepLabel(s.tool, s.args, labels.step),
        status: s.status === 'running' && turn.status !== 'streaming' ? 'done' : s.status,
        detail: s.citations,
      })),
    [turn.steps, turn.status, labels.step],
  )
  const masked = Object.values(turn.redactions).reduce((a, b) => a + b, 0)
  const saved = turn.turn
  const feedback = async (value: 'helpful' | 'not_helpful') => {
    if (!saved) return
    const next = saved.feedback === value ? null : value
    await unwrap(
      api.PUT('/api/v1/chat/turns/{id}/feedback', {
        params: { path: { id: saved.id } },
        body: { value: next },
      }),
    )
    onFeedback({ ...saved, feedback: next })
  }

  return (
    <li className="m-rise flex flex-col gap-3">
      <div className="flex flex-col items-end gap-1">
        <p className="max-w-[85%] rounded-2xl rounded-br-md bg-action px-3.5 py-2 text-sm whitespace-pre-wrap text-white">
          {turn.question}
        </p>
        {masked > 0 ? (
          <span className="text-[11px] text-muted">{t('panel.redacted', { n: masked })}</span>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 rounded-2xl rounded-bl-md border bg-background px-3.5 py-3">
        {steps.length > 0 || turn.status === 'streaming' ? (
          <AgentSteps steps={steps} labels={labels.steps} collapseWhenDone={turn.status !== 'streaming'} />
        ) : null}
        {saved?.answer ? (
          <ChatAnswer
            answer={saved.answer}
            technologyFacts={saved.technologyFacts}
            status={saved.status}
            labels={labels.answer}
            footer={
              <span className="flex items-center gap-1" role="group" aria-label={t('feedback.label')}>
                {(['helpful', 'not_helpful'] as const).map((value) => {
                  const Icon = value === 'helpful' ? ThumbsUp : ThumbsDown
                  const on = saved.feedback === value
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={on}
                      aria-label={t(value === 'helpful' ? 'feedback.helpful' : 'feedback.notHelpful')}
                      onClick={() => void feedback(value)}
                      className={cn(
                        'grid size-7 place-items-center rounded-full transition-[color,background-color,transform] active:scale-90',
                        on
                          ? 'bg-primary/12 text-primary'
                          : 'text-muted hover:bg-surface-2 hover:text-foreground',
                      )}
                    >
                      <Icon aria-hidden className="size-3.5" />
                    </button>
                  )
                })}
              </span>
            }
          />
        ) : turn.text ? (
          <StreamingReply text={turn.text} done={turn.status !== 'streaming'} labels={labels.reply} />
        ) : null}
        {saved?.status === 'stopped' ? <p className="text-xs text-muted">{t('panel.stoppedNote')}</p> : null}
        {saved?.limitReached ? <p className="text-xs text-muted">{t('panel.limitNote')}</p> : null}
        {turn.status === 'failed' ? (
          <p role="alert" className="text-sm font-bold text-danger">
            {turn.error ?? t('panel.failed')}
          </p>
        ) : null}
      </div>
    </li>
  )
}
