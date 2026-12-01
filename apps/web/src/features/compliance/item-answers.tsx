'use client'

import type { Schemas } from '@tig/api-client'
import { AlertTriangle, Ban, Check, Hourglass, Info, Link2, Minus, Plus, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type KeyboardEvent, type ReactNode, useId, useRef } from 'react'
import { cn } from '@/shared/lib/cn'
import { CitationChips } from './citation-chips'

export type Item = Schemas['AssessmentItemDto']
export type CitationView = Schemas['CitationViewDto']
export type CitationRef = Schemas['CitationRefDto']
export type SelfAnswer = 'met' | 'unmet' | 'na'
export type JudgmentValue = 'compliant' | 'noncompliant' | 'exception' | 'na'

/** 설명·의견 최대 길이(FR-010·FR-013) */
export const NOTE_MAX = 2000
/** 판정 의견 최소 길이(미준수·예외 승인·해당 없음, FR-013) */
export const JUDGMENT_NOTE_MIN = 10
/** 항목당 증빙 링크·인용 최대 개수(FR-010) */
export const LINKS_MAX = 5
export const CITATIONS_MAX = 5

const URL_HINT = 'https://'
const isUrl = (url: string) => /^https?:\/\/\S+$/.test(url.trim())

/** 인용 보기 → 저장용 인용 참조(version이면 번호 없음) */
export function citationRefOf(c: Pick<CitationView, 'code' | 'versionNo' | 'target' | 'no'>): CitationRef {
  return {
    code: c.code,
    versionNo: c.versionNo,
    target: c.target,
    ...(c.target !== 'version' && c.no !== undefined ? { no: c.no } : {}),
  }
}

/** `ADR-0046@v2` → 인용 참조(버전 전체) */
export function parseVersionCitation(text: string): CitationRef | null {
  const match = /^([A-Z]+(?:-[A-Z]{2})?-\d{4,})@v(\d+)$/.exec(text.trim())
  if (!match?.[1] || !match[2]) return null
  return { code: match[1], versionNo: Number(match[2]), target: 'version' }
}

/** 판정 기대값(서버 answers.differs와 같다): 충족→준수, 미충족→미준수·예외, 해당 없음→해당 없음 */
const EXPECTED: Record<SelfAnswer, readonly JudgmentValue[]> = {
  met: ['compliant'],
  unmet: ['noncompliant', 'exception'],
  na: ['na'],
}
export function differs(answer: SelfAnswer | null, value: JudgmentValue | null): boolean {
  return answer !== null && value !== null && !EXPECTED[answer].includes(value)
}

/** 한국 시간 오늘(YYYY-MM-DD) */
export function kstToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3_600_000).toISOString().slice(0, 10)
}

/** 날짜 + n개월(월말 보정, 서버 exception.addMonths와 같다) */
export function addMonths(date: string, months: number): string {
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number)
  const target = new Date(Date.UTC(y, m - 1 + months, 1))
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(d, last))
  return target.toISOString().slice(0, 10)
}

export const cleanLinks = (links: { name: string; url: string }[]) =>
  links
    .filter((l) => isUrl(l.url))
    .map((l) => ({ name: l.name.trim() || l.url.trim().slice(0, 80), url: l.url.trim() }))

/* ───────────────────────── 선택(라디오 그룹) ───────────────────────── */

export interface ChoiceOption<V extends string> {
  value: V
  label: string
  icon: typeof Check
  /** 고른 상태 색 */
  on: string
}

export const SELF_TONE: Record<SelfAnswer, { icon: typeof Check; on: string; soft: string }> = {
  met: {
    icon: Check,
    on: 'border-st-accepted bg-st-accepted text-white',
    soft: 'bg-st-accepted/12 text-st-accepted',
  },
  unmet: {
    icon: X,
    on: 'border-st-rejected bg-st-rejected text-white',
    soft: 'bg-st-rejected/12 text-st-rejected',
  },
  na: { icon: Minus, on: 'border-muted bg-muted text-white', soft: 'bg-surface-2 text-muted' },
}

export const JUDGMENT_TONE: Record<JudgmentValue, { icon: typeof Check; on: string; soft: string }> = {
  compliant: {
    icon: Check,
    on: 'border-st-accepted bg-st-accepted text-white',
    soft: 'bg-st-accepted/12 text-st-accepted',
  },
  noncompliant: {
    icon: X,
    on: 'border-st-rejected bg-st-rejected text-white',
    soft: 'bg-st-rejected/12 text-st-rejected',
  },
  exception: {
    icon: AlertTriangle,
    on: 'border-st-needs bg-st-needs text-white',
    soft: 'bg-st-needs/12 text-st-needs',
  },
  na: { icon: Minus, on: 'border-muted bg-muted text-white', soft: 'bg-surface-2 text-muted' },
}

/**
 * 분할 선택(라디오 그룹): 화살표·Home·End로 옮기며 고른다. 고르지 않았으면 첫 칸이 탭 자리를 갖는다.
 */
export function ChoiceGroup<V extends string>({
  label,
  options,
  value,
  disabled,
  onChange,
}: {
  label: string
  options: readonly ChoiceOption<V>[]
  value: V | null
  disabled: boolean
  onChange: (next: V) => void
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const index = options.findIndex((o) => o.value === value)
  const move = (to: number) => {
    const next = (to + options.length) % options.length
    const option = options[next]
    if (!option) return
    onChange(option.value)
    refs.current[next]?.focus()
  }
  const onKey = (event: KeyboardEvent, at: number) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') move(at + 1)
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') move(at - 1)
    else if (event.key === 'Home') move(0)
    else if (event.key === 'End') move(options.length - 1)
    else return
    event.preventDefault()
  }
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className="inline-flex shrink-0 flex-wrap gap-1 rounded-full bg-surface-2/60 p-1"
    >
      {options.map((option, at) => {
        const on = value === option.value
        const Icon = option.icon
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[at] = el
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (index === -1 && at === 0) ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKey(event, at)}
            className={cn(
              'inline-flex h-8 items-center gap-1 rounded-full border border-transparent px-3 text-xs font-bold transition-all duration-200 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:cursor-not-allowed motion-reduce:transition-none',
              on
                ? cn(option.on, 'scale-[1.04] shadow-card')
                : 'text-muted hover:bg-background hover:text-foreground disabled:hover:bg-transparent',
            )}
          >
            <Icon aria-hidden className="size-3.5" strokeWidth={3} />
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

/* ───────────────────────── 설명·의견 ───────────────────────── */

export function NoteField({
  label,
  value,
  disabled,
  error,
  placeholder,
  onChange,
}: {
  label: string
  value: string
  disabled: boolean
  error?: string | null | undefined
  placeholder: string
  onChange: (next: string) => void
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <textarea
        id={id}
        rows={2}
        maxLength={NOTE_MAX}
        disabled={disabled}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          'w-full resize-y rounded-lg border bg-surface px-3 py-2 text-[13px] leading-relaxed outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60',
          error && 'border-st-needs',
        )}
      />
      {error ? (
        <p id={`${id}-error`} className="text-xs font-bold text-st-needs">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/* ───────────────────────── 증빙 링크 ───────────────────────── */

export interface LinkItem {
  name: string
  url: string
}

/** 이름·주소 증빙 링크(최대 5개, http·https만). 리뷰 편집기의 링크 목록과 같은 모양 */
export function LinkListEditor({
  value,
  onChange,
  disabled,
  max,
  addLabel,
}: {
  value: LinkItem[]
  onChange: (next: LinkItem[]) => void
  disabled: boolean
  max: number
  addLabel: string
  compact?: boolean
}) {
  const t = useTranslations('compliance.editor.links')
  const update = (index: number, patch: Partial<LinkItem>) =>
    onChange(value.map((l, i) => (i === index ? { ...l, ...patch } : l)))
  const input =
    'h-9 min-w-0 rounded-lg border bg-background px-3 text-[13px] outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60'
  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {value.map((link, index) => {
            const bad = link.url.trim().length > 0 && !isUrl(link.url)
            return (
              <li key={index} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                <Link2 aria-hidden className="size-4 shrink-0 text-muted" />
                <input
                  aria-label={t('name', { n: index + 1 })}
                  placeholder={t('namePlaceholder')}
                  className={cn(input, 'w-32')}
                  value={link.name}
                  maxLength={80}
                  disabled={disabled}
                  onChange={(event) => update(index, { name: event.target.value })}
                />
                <input
                  aria-label={t('url', { n: index + 1 })}
                  aria-invalid={bad || undefined}
                  placeholder={URL_HINT}
                  type="url"
                  className={cn(input, 'flex-1 font-mono', bad && 'border-danger')}
                  value={link.url}
                  maxLength={500}
                  disabled={disabled}
                  onChange={(event) => update(index, { url: event.target.value })}
                />
                {disabled ? null : (
                  <button
                    type="button"
                    aria-label={t('remove', { n: index + 1 })}
                    onClick={() => onChange(value.filter((_, i) => i !== index))}
                    className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
                  >
                    <X aria-hidden className="size-4" />
                  </button>
                )}
                {bad ? <p className="w-full text-xs font-bold text-danger sm:hidden">{t('bad')}</p> : null}
              </li>
            )
          })}
        </ul>
      ) : null}
      {!disabled && value.length < max ? (
        <button
          type="button"
          onClick={() => onChange([...value, { name: '', url: '' }])}
          className="inline-flex w-fit items-center gap-1 rounded-full border border-dashed px-3 py-1 text-xs font-bold text-muted transition-colors hover:border-primary hover:text-brand"
        >
          <Plus aria-hidden className="size-3.5" />
          {addLabel}
        </button>
      ) : null}
    </div>
  )
}

/* ───────────────────────── 진행 막대 ───────────────────────── */

/** 응답 진행: 숫자와 함께 막대가 차오르고, 다 차면 끝 눈금이 체크로 바뀐다 */
export function AnswerProgress({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = total === 0 ? 100 : Math.round((done / total) * 100)
  const complete = total > 0 && done >= total
  return (
    <div className="flex min-w-48 flex-1 items-center gap-3">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={`${done}/${total}`}
        className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"
      >
        <span
          className={cn(
            'absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none',
            complete ? 'bg-st-accepted' : 'bg-primary',
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-muted tabular-nums">
        {complete ? (
          <Check aria-hidden className="m-check-pop size-3.5 text-st-accepted" strokeWidth={3} />
        ) : null}
        {label} {done}/{total}
      </span>
    </div>
  )
}

/* ───────────────────────── 항목 머리(공용) ───────────────────────── */

/** 금지·퇴출 예정 띠(B-n): 빗금 무늬 세로 띠 */
export function LevelBand({ level }: { level: Item['level'] }) {
  const id = `band${useId().replace(/[^\w-]/g, '')}`
  if (!level) return null
  const tone = level === 'prohibited' ? 'text-st-rejected' : 'text-st-needs'
  return (
    <svg
      aria-hidden
      className={cn('absolute inset-y-0 left-0 h-full w-1.5', tone)}
      preserveAspectRatio="none"
    >
      <defs>
        <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="3" height="6" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}

export function LevelBadge({ level }: { level: Item['level'] }) {
  const t = useTranslations('compliance.editor.level')
  if (!level) return null
  const Icon = level === 'prohibited' ? Ban : Hourglass
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black',
        level === 'prohibited' ? 'bg-st-rejected/12 text-st-rejected' : 'bg-st-needs/12 text-st-needs',
      )}
    >
      <Icon aria-hidden className="size-3" strokeWidth={2.5} />
      {t(level)}
    </span>
  )
}

/**
 * 항목 한 줄: 키·질문·안내·근거 인용·필수·증빙 표시, B-n이면 기술과 금지·퇴출 예정 띠. 응답 칸은 children.
 */
export function ItemRow({
  item,
  tone,
  flagged = false,
  aside,
  children,
  className,
  exiting = false,
}: {
  item: Item
  /** 키 배지 색(응답·판정 결과) */
  tone?: string | undefined
  flagged?: boolean
  /** 질문 오른쪽(선택 칸 등) */
  aside?: ReactNode
  children?: ReactNode
  className?: string
  /** 재계산으로 빠지는 중(보조 기술에서 숨김) */
  exiting?: boolean
}) {
  const t = useTranslations('compliance.editor.items')
  const baseline = item.kind === 'baseline'
  return (
    <li
      id={`item-${item.key}`}
      aria-labelledby={`item-${item.key}-q`}
      aria-hidden={exiting || undefined}
      inert={exiting || undefined}
      className={cn(
        'relative flex scroll-mt-40 flex-col gap-3 p-4 transition-colors duration-500 sm:pl-5',
        flagged && 'bg-st-needs/6',
        className,
      )}
    >
      <LevelBand level={item.level} />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <span
          className={cn(
            'inline-flex h-7 min-w-11 shrink-0 items-center justify-center self-start rounded-full px-2 font-mono text-xs font-black transition-colors duration-300',
            tone ?? 'bg-surface-2 text-muted',
          )}
        >
          {item.key}
        </span>
        <div className="min-w-0 flex-1">
          {baseline && item.technology ? (
            <p className="mb-1 flex flex-wrap items-center gap-2">
              <span className="text-base font-black text-foreground">{item.technology.name}</span>
              <LevelBadge level={item.level} />
              {item.versionLabel ? (
                <span className="font-mono text-[11px] text-muted">{item.versionLabel}</span>
              ) : null}
            </p>
          ) : null}
          <p id={`item-${item.key}-q`} className="text-sm leading-relaxed font-bold text-foreground">
            {item.question}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            {item.required ? (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 font-bold text-brand">
                {t('required')}
              </span>
            ) : null}
            {item.evidenceRequired ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-st-review/12 px-2 py-0.5 font-bold text-st-review">
                <Link2 aria-hidden className="size-3" />
                {t('evidenceRequired')}
              </span>
            ) : null}
            {item.area ? (
              <span className="rounded-full border px-2 py-0.5 font-bold text-muted">{item.area}</span>
            ) : null}
            {item.grounds.map((g) => (
              <span
                key={g.label}
                title={[g.title, g.retired ? t('retired') : null].filter(Boolean).join(' · ') || undefined}
                className={cn(
                  'rounded-full border px-2 py-0.5 font-mono font-bold text-muted',
                  g.retired && 'border-st-needs/50 text-st-needs line-through decoration-1',
                )}
              >
                {g.label}
                {g.retired ? <span className="sr-only"> ({t('retired')})</span> : null}
              </span>
            ))}
            {item.groundChanged ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-st-needs/12 px-2 py-0.5 font-bold text-st-needs">
                <AlertTriangle aria-hidden className="size-3" />
                {t('groundChanged')}
              </span>
            ) : null}
            {flagged ? (
              <span className="rounded-full bg-st-needs px-2 py-0.5 font-bold text-white">
                {t('flagged')}
              </span>
            ) : null}
          </div>
          {item.guide ? (
            <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted">
              <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              {item.guide}
            </p>
          ) : null}
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>
      {children ? <div className="flex flex-col gap-2 lg:pl-14">{children}</div> : null}
    </li>
  )
}

/** 항목 응답 표(T036): 머리(제목·진행 막대)와 항목 목록. 항목별 응답 칸은 renderItem이 그린다 */
export function ItemAnswers({
  id,
  title,
  lead,
  progress,
  children,
}: {
  id: string
  title: string
  lead?: string
  progress?: { done: number; total: number; label: string } | undefined
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2 id={id} className="text-xl font-black tracking-tight text-brand">
            {title}
          </h2>
          {lead ? <p className="mt-1 text-xs text-muted">{lead}</p> : null}
        </div>
        {progress ? (
          <div className="w-full max-w-sm">
            <AnswerProgress {...progress} />
          </div>
        ) : null}
      </div>
      <ol className="flex flex-col divide-y overflow-hidden rounded-2xl border bg-background">{children}</ol>
    </section>
  )
}

/** 자가 점검 응답 읽기 전용(판정 화면·잠긴 자가 점검) */
export function SelfAnswerView({ self }: { self: Item['self'] }) {
  const t = useTranslations('compliance.editor')
  const answer = self.answer
  const tone = answer ? SELF_TONE[answer] : null
  const Icon = tone?.icon ?? Minus
  return (
    <div className="flex flex-col gap-2">
      <span
        className={cn(
          'inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-1 text-xs font-black',
          tone ? tone.soft : 'bg-surface-2 text-muted',
        )}
      >
        <Icon aria-hidden className="size-3.5" strokeWidth={3} />
        {answer ? t(`answer.${answer}`) : t('answer.none')}
      </span>
      {self.note ? (
        <p className="text-[13px] leading-relaxed whitespace-pre-wrap text-foreground">{self.note}</p>
      ) : null}
      {self.links.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {self.links.map((link) => (
            <li key={link.url} className="flex min-w-0 items-center gap-1.5 text-xs">
              <Link2 aria-hidden className="size-3.5 shrink-0 text-muted" />
              <a
                href={link.url}
                target="_blank"
                rel="noreferrer noopener"
                className="truncate font-bold text-primary underline-offset-2 hover:underline"
              >
                {link.name}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {self.citations.length > 0 ? <CitationChips citations={self.citations} /> : null}
    </div>
  )
}
