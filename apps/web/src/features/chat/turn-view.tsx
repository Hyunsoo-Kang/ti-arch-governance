'use client'

import { useMemo, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { LikeBurst } from '@/shared/ui/motion/like-burst'
import { type AgentStep, AgentSteps } from '@/shared/ui/agent-steps/agent-steps'
import { ChatAnswer } from './chat-answer'
import type { ChatLabels } from './chat-labels'
import { stepLabel } from '@/shared/ui/agent-steps/step-label'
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
        label: stepLabel(s.tool, s.input, labels.step),
        status: s.status === 'running' && turn.status !== 'streaming' ? 'done' : s.status,
        detail: s.citations,
      })),
    [turn.steps, turn.status, labels.step],
  )
  // 흘려 본 답은 마지막 단어가 드러난 뒤에 검증된 답으로 바꾼다(지난 대화는 바로)
  const live = useRef(turn.status === 'streaming')
  const [revealed, setRevealed] = useState(false)
  const showAnswer = !live.current || revealed
  const masked = Object.values(turn.redactions).reduce((a, b) => a + b, 0)
  const saved = turn.turn
  const thinkingOnly = steps.length === 0 && !(showAnswer && saved?.answer) && turn.status === 'streaming'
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
      <div
        className={cn(
          'flex flex-col gap-2 transition-[padding,border-color,background-color] duration-300',
          // 점만 보이는 동안은 카드 없이 작은 알약만 둔다
          thinkingOnly
            ? 'border border-transparent'
            : 'rounded-2xl rounded-bl-md border bg-background px-3.5 py-3',
        )}
      >
        {steps.length > 0 ? (
          <AgentSteps steps={steps} labels={labels.steps} collapseWhenDone={turn.status !== 'streaming'} />
        ) : null}
        {showAnswer && saved?.answer ? (
          <div className="m-rise">
            <ChatAnswer
              answer={saved.answer}
              technologyFacts={saved.technologyFacts}
              status={saved.status}
              labels={labels.answer}
              footer={
                <span className="flex items-center gap-0.5" role="group" aria-label={t('feedback.label')}>
                  <LikeBurst
                    kind="up"
                    pressed={saved.feedback === 'helpful'}
                    label={t('feedback.helpful')}
                    onToggle={() => void feedback('helpful')}
                  />
                  <LikeBurst
                    kind="down"
                    pressed={saved.feedback === 'not_helpful'}
                    label={t('feedback.notHelpful')}
                    onToggle={() => void feedback('not_helpful')}
                  />
                </span>
              }
            />
          </div>
        ) : turn.status === 'streaming' || turn.text ? (
          <StreamingReply
            text={turn.text}
            done={turn.status !== 'streaming'}
            labels={labels.reply}
            onRevealed={() => setRevealed(true)}
          />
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
