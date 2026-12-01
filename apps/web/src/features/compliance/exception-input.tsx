'use client'

import { CalendarClock, FileCheck2, PenLine } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId } from 'react'
import { cn } from '@/shared/lib/cn'
import { useEvidenceCandidates } from './evidence-drawer'
import { addMonths, ChoiceGroup, type Item, kstToday } from './item-answers'

export type ExceptionDraft = { kind: 'adr'; adr: string } | { kind: 'own'; reason: string; expiresOn: string }

/** 자체 예외 사유 길이(FR-023) */
export const OWN_REASON_MIN = 10
export const OWN_REASON_MAX = 2000
/** 자체 예외 최대 기간(개월) */
export const EXCEPTION_MAX_MONTHS = 12

/** 예외 입력 문제(메시지 키) — 없으면 null. 서버 judgmentIssues·expiryProblem과 같은 규칙 */
export function exceptionProblem(
  draft: ExceptionDraft | null,
  today: string,
): 'needChoice' | 'needAdr' | 'reasonShort' | 'needExpiry' | 'expiryRange' | null {
  if (!draft) return 'needChoice'
  if (draft.kind === 'adr') return draft.adr ? null : 'needAdr'
  if (draft.reason.trim().length < OWN_REASON_MIN) return 'reasonShort'
  if (!draft.expiresOn) return 'needExpiry'
  if (draft.expiresOn < today || draft.expiresOn > addMonths(today, EXCEPTION_MAX_MONTHS))
    return 'expiryRange'
  return null
}

/**
 * 예외 승인 근거(T037, FR-021·FR-023): (a) 예외 사유를 가진 승인 ADR 인용 — 참고 증빙의 ADR·항목의 예외 후보 ADR,
 * 또는 (b) 자체 예외 — 사유 10~2,000자와 만료일(오늘~12개월). 만료일은 12개월 눈금 위에 표시한다.
 */
export function ExceptionInput({
  code,
  versionNo,
  item,
  value,
  disabled,
  showErrors,
  onChange,
}: {
  code: string
  versionNo: number
  item: Item
  value: ExceptionDraft | null
  disabled: boolean
  /** 고른 뒤에만 문제를 보인다 */
  showErrors: boolean
  onChange: (next: ExceptionDraft) => void
}) {
  const t = useTranslations('compliance.editor.exception')
  const id = useId()
  const today = kstToday()
  const max = addMonths(today, EXCEPTION_MAX_MONTHS)
  const candidates = useEvidenceCandidates(code, versionNo)
  const adrs = new Map<string, { title: string | null; reason: string | null }>()
  if (item.adrCandidate) adrs.set(item.adrCandidate, { title: null, reason: null })
  for (const a of candidates.data?.get(item.key)?.adrs ?? [])
    adrs.set(a.citation, { title: a.title, reason: a.exceptionReason })
  if (value?.kind === 'adr' && value.adr && !adrs.has(value.adr))
    adrs.set(value.adr, { title: null, reason: null })

  const problem = exceptionProblem(value, today)
  const kind = value?.kind ?? null
  const own = value?.kind === 'own' ? value : { kind: 'own' as const, reason: '', expiresOn: '' }

  return (
    <fieldset
      className="m-wipe-down flex flex-col gap-3 rounded-xl border border-st-needs/40 bg-st-needs/5 p-4"
      aria-describedby={showErrors && problem ? `${id}-error` : undefined}
    >
      <legend className="sr-only">{t('legend', { key: item.key })}</legend>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs font-black text-st-needs">{t('legend', { key: item.key })}</span>
        <ChoiceGroup
          label={t('legend', { key: item.key })}
          value={kind}
          disabled={disabled}
          options={[
            { value: 'adr', label: t('adr'), icon: FileCheck2, on: 'border-st-needs bg-st-needs text-white' },
            { value: 'own', label: t('own'), icon: PenLine, on: 'border-st-needs bg-st-needs text-white' },
          ]}
          onChange={(next) =>
            next === 'adr'
              ? onChange({ kind: 'adr', adr: value?.kind === 'adr' ? value.adr : (item.adrCandidate ?? '') })
              : onChange(own)
          }
        />
      </div>

      {kind === 'adr' ? (
        adrs.size === 0 ? (
          <p className="text-xs text-muted">{t('adrNone')}</p>
        ) : (
          <div role="radiogroup" aria-label={t('adrPick')} className="flex flex-col gap-1.5">
            {[...adrs.entries()].map(([citation, info]) => {
              const on = value?.kind === 'adr' && value.adr === citation
              return (
                <label
                  key={citation}
                  className={cn(
                    'flex cursor-pointer items-start gap-2.5 rounded-lg border bg-background p-2.5 text-xs transition-colors has-focus-visible:ring-2 has-focus-visible:ring-primary',
                    on ? 'border-st-needs' : 'hover:border-muted',
                    disabled && 'cursor-not-allowed opacity-60',
                  )}
                >
                  <input
                    type="radio"
                    name={`${id}-adr`}
                    className="mt-0.5 accent-[var(--st-needs)]"
                    checked={on}
                    disabled={disabled}
                    onChange={() => onChange({ kind: 'adr', adr: citation })}
                  />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold">{citation}</span>
                      {citation === item.adrCandidate ? (
                        <span className="rounded-full bg-st-needs/15 px-1.5 font-bold text-st-needs">
                          {t('candidate')}
                        </span>
                      ) : null}
                      {info.title ? <span className="font-bold">{info.title}</span> : null}
                    </span>
                    {info.reason ? <span className="line-clamp-2 text-muted">{info.reason}</span> : null}
                  </span>
                </label>
              )
            })}
          </div>
        )
      ) : null}

      {kind === 'own' ? (
        <div className="flex flex-col gap-3">
          <label htmlFor={`${id}-reason`} className="flex flex-col gap-1 text-xs font-bold">
            {t('reason')}
            <textarea
              id={`${id}-reason`}
              rows={2}
              maxLength={OWN_REASON_MAX}
              disabled={disabled}
              value={own.reason}
              aria-invalid={(showErrors && problem === 'reasonShort') || undefined}
              onChange={(event) => onChange({ ...own, reason: event.target.value })}
              className={cn(
                'w-full resize-y rounded-lg border bg-background px-3 py-2 text-[13px] font-normal leading-relaxed outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60',
                showErrors && problem === 'reasonShort' && 'border-st-needs',
              )}
            />
            <span className="font-normal text-muted tabular-nums">
              {t('reasonHint', { count: own.reason.trim().length, min: OWN_REASON_MIN })}
            </span>
          </label>
          <div className="flex flex-wrap items-end gap-4">
            <label htmlFor={`${id}-expires`} className="flex flex-col gap-1 text-xs font-bold">
              <span className="inline-flex items-center gap-1">
                <CalendarClock aria-hidden className="size-3.5" />
                {t('expiresOn')}
              </span>
              <input
                id={`${id}-expires`}
                type="date"
                min={today}
                max={max}
                disabled={disabled}
                value={own.expiresOn}
                aria-describedby={`${id}-expires-hint`}
                aria-invalid={
                  (showErrors && (problem === 'needExpiry' || problem === 'expiryRange')) || undefined
                }
                onChange={(event) => onChange({ ...own, expiresOn: event.target.value })}
                className="h-9 rounded-lg border bg-background px-3 font-mono text-[13px] font-normal outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60"
              />
            </label>
            <ExpiryTimeline today={today} max={max} value={own.expiresOn} />
          </div>
          <p id={`${id}-expires-hint`} className="-mt-1 text-xs text-muted">
            {t('expiresHint', { today, max })}
          </p>
        </div>
      ) : null}

      {showErrors && problem ? (
        <p id={`${id}-error`} className="text-xs font-bold text-st-needs">
          {t(problem, { today, max, min: OWN_REASON_MIN })}
        </p>
      ) : null}
    </fieldset>
  )
}

/** 오늘~12개월 눈금 위 만료일 표식(장식, 날짜는 입력란이 알린다) */
function ExpiryTimeline({ today, max, value }: { today: string; max: string; value: string }) {
  const start = Date.parse(today)
  const span = Date.parse(max) - start
  const at = value ? Math.min(1, Math.max(0, (Date.parse(value) - start) / span)) : null
  const W = 220
  const out = value !== '' && (value < today || value > max)
  return (
    <svg aria-hidden viewBox={`0 0 ${W} 28`} className="h-7 w-56 max-w-full text-muted">
      <line x1="4" x2={W - 4} y1="18" y2="18" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
      {Array.from({ length: EXCEPTION_MAX_MONTHS + 1 }, (_, m) => {
        const x = 4 + ((W - 8) * m) / EXCEPTION_MAX_MONTHS
        return (
          <line
            key={m}
            x1={x}
            x2={x}
            y1={m % 3 === 0 ? 12 : 15}
            y2="21"
            stroke="currentColor"
            strokeOpacity={m % 3 === 0 ? 0.7 : 0.35}
          />
        )
      })}
      {at !== null ? (
        <g
          className={cn(
            'transition-transform duration-500 ease-out motion-reduce:transition-none',
            out ? 'text-danger' : 'text-st-needs',
          )}
          style={{ transform: `translateX(${4 + (W - 8) * at}px)` }}
        >
          <line x1="0" x2="0" y1="4" y2="22" stroke="currentColor" strokeWidth="2" />
          <circle cx="0" cy="4" r="3.5" fill="currentColor" />
          <rect x={-(W - 8) * at} y="17" width={(W - 8) * at} height="2" fill="currentColor" opacity="0.6" />
        </g>
      ) : null}
    </svg>
  )
}
