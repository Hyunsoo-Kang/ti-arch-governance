'use client'

import type { Schemas } from '@tig/api-client'
import { Check, Info, Minus, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type KeyboardEvent, useRef } from 'react'
import { cn } from '@/shared/lib/cn'
import { type LinkItem, LinkListEditor } from './link-list-editor'

type Item = Schemas['ChecklistItemDto']
export type AnswerValue = 'met' | 'unmet' | 'na'
export interface DraftAnswer {
  itemNo: number
  answer: AnswerValue | null
  note: string
  evidence: LinkItem[]
}

const SEGMENTS = [
  { key: 'met', tone: 'bg-st-accepted' },
  { key: 'unmet', tone: 'bg-st-rejected' },
  { key: 'na', tone: 'bg-muted' },
] as const

const CHOICES: { value: AnswerValue; icon: typeof Check; on: string }[] = [
  { value: 'met', icon: Check, on: 'border-st-accepted bg-st-accepted text-white' },
  { value: 'unmet', icon: X, on: 'border-st-rejected bg-st-rejected text-white' },
  { value: 'na', icon: Minus, on: 'border-muted bg-muted text-white' },
]

export function summarize(answers: DraftAnswer[]) {
  const count = (v: AnswerValue | null) => answers.filter((a) => a.answer === v).length
  return { met: count('met'), unmet: count('unmet'), na: count('na'), unanswered: count(null) }
}

/** 응답 요약 막대: 충족·미충족·해당 없음·미응답 비율이 차오른다 */
export function AnswerSummaryBar({ summary }: { summary: ReturnType<typeof summarize> }) {
  const t = useTranslations('reviews.editor')
  const total = summary.met + summary.unmet + summary.na + summary.unanswered
  const pct = (n: number) => (total === 0 ? 0 : (n / total) * 100)
  return (
    <div className="flex flex-col gap-1.5">
      <div aria-hidden className="flex h-2 overflow-hidden rounded-full bg-surface-2">
        {SEGMENTS.map(({ key, tone }) => (
          <span
            key={key}
            className={cn(
              'h-full transition-[width] duration-500 ease-out motion-reduce:transition-none',
              tone,
            )}
            style={{ width: `${pct(summary[key])}%` }}
          />
        ))}
      </div>
      <p className="text-xs text-muted tabular-nums">{t('summaryBar', summary)}</p>
    </div>
  )
}

/** 응답 고르기: 화살표로 옮기는 라디오 그룹(충족·미충족·해당 없음) */
function AnswerChoice({
  item,
  value,
  disabled,
  onChange,
}: {
  item: Item
  value: AnswerValue | null
  disabled: boolean
  onChange: (next: AnswerValue) => void
}) {
  const t = useTranslations('reviews.answer')
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const index = CHOICES.findIndex((c) => c.value === value)
  const onKey = (event: KeyboardEvent, at: number) => {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0
    if (step === 0) return
    event.preventDefault()
    const next = (at + step + CHOICES.length) % CHOICES.length
    const choice = CHOICES[next]
    if (!choice) return
    onChange(choice.value)
    refs.current[next]?.focus()
  }
  return (
    <div role="radiogroup" aria-label={`${item.no}. ${item.question}`} className="flex shrink-0 gap-1">
      {CHOICES.map((choice, at) => {
        const on = value === choice.value
        const Icon = choice.icon
        return (
          <button
            key={choice.value}
            ref={(el) => {
              refs.current[at] = el
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (index === -1 && at === 0) ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(choice.value)}
            onKeyDown={(event) => onKey(event, at)}
            className={cn(
              'inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-bold transition-all duration-200 disabled:cursor-not-allowed',
              on ? cn(choice.on, 'scale-105 shadow-card') : 'bg-background text-muted hover:bg-surface-2',
            )}
          >
            <Icon aria-hidden className="size-3.5" strokeWidth={3} />
            {t(choice.value)}
          </button>
        )
      })}
    </div>
  )
}

/** 체크리스트 응답 표(005 FR-011·FR-012): 미충족·해당 없음은 설명 필수, 증빙 필요 항목이 충족이면 증빙 ≥1 */
export function ChecklistAnswers({
  items,
  answers,
  disabled,
  flagged,
  onChange,
}: {
  items: Item[]
  answers: DraftAnswer[]
  disabled: boolean
  /** 사전 검사가 짚은 항목 번호 */
  flagged: Set<number>
  onChange: (next: DraftAnswer[]) => void
}) {
  const t = useTranslations('reviews.editor')
  const byNo = new Map(answers.map((a) => [a.itemNo, a]))
  const update = (itemNo: number, patch: Partial<DraftAnswer>) =>
    onChange(
      items.map((item) => {
        const current = byNo.get(item.no) ?? { itemNo: item.no, answer: null, note: '', evidence: [] }
        return item.no === itemNo ? { ...current, ...patch } : current
      }),
    )

  return (
    <section aria-labelledby="review-checklist" className="flex flex-col gap-3">
      <div>
        <h2 id="review-checklist" className="text-sm font-black text-brand">
          {t('checklist')}
        </h2>
        <p className="mt-1 text-xs text-muted">{t('checklistLead')}</p>
      </div>
      <AnswerSummaryBar
        summary={summarize(
          items.map((i) => byNo.get(i.no) ?? { itemNo: i.no, answer: null, note: '', evidence: [] }),
        )}
      />
      <ol className="flex flex-col divide-y overflow-hidden rounded-2xl border bg-background">
        {items.map((item) => {
          const a = byNo.get(item.no) ?? { itemNo: item.no, answer: null, note: '', evidence: [] }
          const needNote = (a.answer === 'unmet' || a.answer === 'na') && a.note.trim().length === 0
          const needEvidence =
            item.evidenceRequired && a.answer === 'met' && a.evidence.filter((l) => l.url.trim()).length === 0
          return (
            <li
              key={item.no}
              id={`item-${item.no}`}
              className={cn(
                'flex flex-col gap-3 p-4 transition-colors',
                flagged.has(item.no) && 'bg-st-needs/5',
              )}
            >
              <div className="flex flex-col gap-3 md:flex-row md:items-start">
                <span
                  className={cn(
                    'grid size-7 shrink-0 place-items-center rounded-full text-xs font-black transition-colors duration-300',
                    a.answer === 'met'
                      ? 'bg-st-accepted/15 text-st-accepted'
                      : a.answer === 'unmet'
                        ? 'bg-st-rejected/15 text-st-rejected'
                        : 'bg-surface-2 text-muted',
                  )}
                >
                  {item.no}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-foreground">{item.question}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                    {item.required ? (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 font-bold text-brand">
                        {t('required')}
                      </span>
                    ) : null}
                    {item.evidenceRequired ? (
                      <span className="rounded-full bg-st-review/12 px-2 py-0.5 font-bold text-st-review">
                        {t('evidenceRequired')}
                      </span>
                    ) : null}
                    {item.grounds.map((g) => (
                      <span
                        key={g.label}
                        title={g.title ?? undefined}
                        className={cn(
                          'rounded-full border px-2 py-0.5 font-mono font-bold text-muted',
                          g.retired && 'border-st-needs/50 text-st-needs',
                        )}
                      >
                        {g.label}
                      </span>
                    ))}
                  </div>
                  {item.guide ? (
                    <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted">
                      <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                      {item.guide}
                    </p>
                  ) : null}
                </div>
                <AnswerChoice
                  item={item}
                  value={a.answer}
                  disabled={disabled}
                  onChange={(answer) => update(item.no, { answer })}
                />
              </div>
              {a.answer !== null ? (
                <div className="flex flex-col gap-2 md:pl-10 motion-safe:animate-in motion-safe:fade-in">
                  <label className="flex flex-col gap-1">
                    <span className="sr-only">
                      {item.no}. {t('note')}
                    </span>
                    <textarea
                      rows={2}
                      maxLength={2000}
                      disabled={disabled}
                      placeholder={t('notePlaceholder')}
                      aria-invalid={needNote || undefined}
                      value={a.note}
                      onChange={(event) => update(item.no, { note: event.target.value })}
                      className={cn(
                        'w-full resize-y rounded-lg border bg-surface px-3 py-2 text-[13px] leading-relaxed outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60',
                        needNote && 'border-st-needs',
                      )}
                    />
                  </label>
                  {needNote ? <p className="text-xs font-bold text-st-needs">{t('needNote')}</p> : null}
                  {item.evidenceRequired || a.evidence.length > 0 ? (
                    <LinkListEditor
                      compact
                      value={a.evidence}
                      max={5}
                      disabled={disabled}
                      addLabel={t('addEvidence')}
                      onChange={(evidence) => update(item.no, { evidence })}
                    />
                  ) : disabled ? null : (
                    <button
                      type="button"
                      onClick={() => update(item.no, { evidence: [{ name: '', url: '' }] })}
                      className="w-fit text-xs font-bold text-muted underline-offset-2 hover:text-brand hover:underline"
                    >
                      + {t('addEvidence')}
                    </button>
                  )}
                  {needEvidence ? (
                    <p className="text-xs font-bold text-st-needs">{t('needEvidence')}</p>
                  ) : null}
                </div>
              ) : null}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
