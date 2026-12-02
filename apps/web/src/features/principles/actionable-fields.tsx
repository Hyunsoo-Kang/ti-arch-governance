'use client'

import { ArrowDown, ArrowUp, Check, CircleDashed, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ReactNode, useId, useRef } from 'react'
import { cn } from '@/shared/lib/cn'
import { IMPACT_ICONS, IMPACT_KEYS } from './actionable-body'

/** 실행형 본문 초안(`principle@2`). 필드 이름은 저장 API(EditPrincipleDraftDto)와 같다 */
export interface ActionableDraft {
  statement: string
  problem: string
  benefits: string[]
  dos: string[]
  donts: string[]
  checks: string[]
  exceptions: { conditions: string; process: string }
  impacts: { organization: string; technology: string; cost: string }
}

/** data-model PrincipleBodyV2 한도 */
export const LIMITS = {
  statement: 300,
  problem: 1000,
  item: 300,
  items: 12,
  conditions: 1000,
  process: 500,
  impact: 600,
} as const

export type ListKey = 'benefits' | 'dos' | 'donts' | 'checks'
/** 검토 요청에 필요한 구역(FR-002). 이름은 편집기 위쪽에서 따로 다룬다 */
export const REQUIRED = ['statement', 'problem', 'benefits', 'dos', 'checks', 'impacts'] as const
export type RequiredKey = (typeof REQUIRED)[number]

const filled = (items: string[]) => items.some((item) => item.trim())

export function isFilled(draft: ActionableDraft, key: RequiredKey): boolean {
  switch (key) {
    case 'statement':
    case 'problem':
      return draft[key].trim().length > 0
    case 'impacts':
      return IMPACT_KEYS.some((k) => draft.impacts[k].trim())
    default:
      return filled(draft[key])
  }
}

/** 서버 오류 필드 → 편집기 구역(같은 구역의 칸 오류를 한데 보인다) */
export const SECTION_OF_FIELD: Record<string, SectionId> = {
  statement: 'statement',
  problem: 'why',
  benefits: 'why',
  dos: 'practice',
  donts: 'practice',
  checks: 'checks',
  exceptions: 'exceptions',
  impacts: 'impacts',
}
type SectionId = 'statement' | 'why' | 'practice' | 'checks' | 'exceptions' | 'impacts'

const inputBox =
  'w-full rounded-xl border bg-background px-3.5 py-2.5 text-[15px] leading-7 transition-colors placeholder:text-muted/70 focus:border-primary focus:outline-none disabled:opacity-60 aria-invalid:border-danger'

function Count({ id, used, max }: { id: string; used: number; max: number }) {
  const t = useTranslations('principles.editor')
  return (
    <span
      id={id}
      className={cn('text-[11px] tabular-nums', used >= max ? 'font-bold text-danger' : 'text-muted')}
    >
      {t('count', { count: used, max })}
    </span>
  )
}

function Need({ required, done }: { required: boolean; done: boolean }) {
  const t = useTranslations('principles.editor.v2')
  if (!required)
    return (
      <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-muted">
        {t('optional')}
      </span>
    )
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold transition-colors duration-300 motion-reduce:transition-none',
        done ? 'bg-st-accepted/12 text-st-accepted' : 'bg-st-needs/14 text-st-needs',
      )}
    >
      {done ? (
        <Check aria-hidden strokeWidth={3} className="size-3" />
      ) : (
        <CircleDashed aria-hidden strokeWidth={2.5} className="size-3" />
      )}
      {done ? t('filled') : t('required')}
    </span>
  )
}

function Section({
  id,
  n,
  title,
  guide,
  need,
  error,
  children,
}: {
  id: SectionId
  n: number
  title: string
  guide: string
  need: ReactNode
  error?: string | undefined
  children: ReactNode
}) {
  return (
    <section
      id={`section-${id}`}
      aria-labelledby={`section-${id}-title`}
      className="grid scroll-mt-32 gap-4 border-t pt-7 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10"
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="font-mono text-xs font-semibold tracking-[0.2em] text-muted tabular-nums"
          >
            {String(n).padStart(2, '0')}
          </span>
          <h2 id={`section-${id}-title`} className="text-base font-black text-brand">
            {title}
          </h2>
          {need}
        </div>
        <p className="text-xs leading-relaxed text-muted">{guide}</p>
        {error ? (
          <p role="alert" className="text-xs font-bold text-danger">
            {error}
          </p>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-5">{children}</div>
    </section>
  )
}

function TextBox({
  label,
  value,
  onChange,
  max,
  placeholder,
  rows = 3,
  error,
  disabled,
  required = false,
  large = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  max: number
  placeholder: string
  rows?: number
  error?: string | undefined
  disabled: boolean
  required?: boolean
  large?: boolean
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-foreground">
        {label}
        {required ? (
          <span aria-hidden className="ml-1 text-st-needs">
            *
          </span>
        ) : null}
      </label>
      <textarea
        id={id}
        value={value}
        rows={rows}
        maxLength={max}
        placeholder={placeholder}
        disabled={disabled}
        aria-required={required || undefined}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={`${id}-count`}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          inputBox,
          'resize-y [field-sizing:content]',
          large && 'text-lg leading-8 font-semibold tracking-[-0.01em]',
        )}
      />
      <div className="flex justify-between gap-2">
        <span className="text-xs text-danger" role={error ? 'alert' : undefined}>
          {error}
        </span>
        <Count id={`${id}-count`} used={value.length} max={max} />
      </div>
    </div>
  )
}

const MARKERS: Record<ListKey, (i: number) => ReactNode> = {
  benefits: () => <Sparkles aria-hidden strokeWidth={1.75} className="size-4 text-link" />,
  dos: () => <Check aria-hidden strokeWidth={2.75} className="size-4 text-st-accepted" />,
  donts: () => <X aria-hidden strokeWidth={2.75} className="size-4 text-st-rejected" />,
  checks: (i) => (
    <span aria-hidden className="font-mono text-xs font-bold text-link tabular-nums">
      Q{i + 1}
    </span>
  ),
}

/**
 * 목록 구역 입력. 비어 있으면 빈 칸 하나를 보여 바로 쓸 수 있게 하고, Enter로 다음 항목을 더한다(한글 조합 중에는 무시).
 * 순서 바꾸기·지우기는 단추로 하며 옮긴 뒤에도 같은 단추에 초점을 둔다.
 */
function ListField({
  kind,
  label,
  placeholder,
  items,
  onChange,
  error,
  disabled,
  required = false,
}: {
  kind: ListKey
  label: string
  placeholder: string
  items: string[]
  onChange: (items: string[]) => void
  error?: string | undefined
  disabled: boolean
  required?: boolean
}) {
  const t = useTranslations('principles.editor.v2.list')
  const id = useId()
  const refs = useRef<(HTMLTextAreaElement | null)[]>([])
  const rows = items.length > 0 ? items : ['']
  const full = rows.length >= LIMITS.items
  const focus = (target: () => HTMLElement | null | undefined) =>
    requestAnimationFrame(() => target()?.focus())

  const insertAfter = (i: number) => {
    if (full) return
    onChange([...rows.slice(0, i + 1), '', ...rows.slice(i + 1)])
    focus(() => refs.current[i + 1])
  }
  const remove = (i: number) => {
    onChange(rows.filter((_, j) => j !== i))
    focus(() => refs.current[Math.max(0, i - 1)])
  }
  const move = (i: number, step: -1 | 1) => {
    const j = i + step
    if (j < 0 || j >= rows.length) return
    const next = [...rows]
    ;[next[i], next[j]] = [next[j] ?? '', next[i] ?? '']
    onChange(next)
    const edge = j === 0 || j === rows.length - 1
    focus(() => (edge ? refs.current[j] : document.getElementById(`${id}-${step < 0 ? 'up' : 'down'}-${j}`)))
  }

  const iconButton =
    'grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:pointer-events-none disabled:opacity-30'

  return (
    <fieldset className="flex min-w-0 flex-col gap-2" aria-describedby={`${id}-limit`}>
      <legend className="mb-2 flex w-full items-center gap-2 text-sm font-bold text-foreground">
        {label}
        {required ? (
          <span aria-hidden className="text-st-needs">
            *
          </span>
        ) : null}
        <span id={`${id}-limit`} className="ml-auto text-[11px] font-medium text-muted tabular-nums">
          {t('limit', { count: items.filter((item) => item.trim()).length, max: LIMITS.items })}
        </span>
      </legend>
      <ol className="flex flex-col gap-2">
        {rows.map((item, i) => {
          const name = t('item', { label, n: i + 1 })
          const phantom = rows.length === 1 && item === ''
          return (
            <li
              key={i}
              className={cn(
                'group/row flex items-start gap-2 rounded-xl border bg-background py-1.5 pr-1.5 pl-3 transition-colors focus-within:border-primary',
                error && 'border-danger/60',
              )}
            >
              <span className="grid h-9 w-6 shrink-0 place-items-center">{MARKERS[kind](i)}</span>
              <div className="flex min-w-0 flex-1 flex-col">
                <textarea
                  ref={(el) => {
                    refs.current[i] = el
                  }}
                  aria-label={name}
                  aria-describedby={`${id}-count-${i}`}
                  aria-invalid={Boolean(error) || undefined}
                  rows={1}
                  value={item}
                  maxLength={LIMITS.item}
                  disabled={disabled}
                  placeholder={i === 0 ? placeholder : undefined}
                  onChange={(event) => onChange(rows.map((r, j) => (j === i ? event.target.value : r)))}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing) return
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      insertAfter(i)
                    } else if (event.key === 'Backspace' && item === '' && rows.length > 1) {
                      event.preventDefault()
                      remove(i)
                    }
                  }}
                  className="min-h-9 w-full resize-none bg-transparent py-1.5 text-[15px] leading-6 [field-sizing:content] placeholder:text-muted/70 focus:outline-none disabled:opacity-60"
                />
                <span
                  className={cn(
                    'self-end transition-opacity',
                    item.length >= LIMITS.item * 0.8
                      ? 'opacity-100'
                      : 'opacity-0 group-focus-within/row:opacity-100',
                  )}
                >
                  <Count id={`${id}-count-${i}`} used={item.length} max={LIMITS.item} />
                </span>
              </div>
              {disabled ? null : (
                <div className="flex shrink-0 items-center">
                  <button
                    id={`${id}-up-${i}`}
                    type="button"
                    disabled={i === 0}
                    aria-label={t('moveUp', { label, n: i + 1 })}
                    onClick={() => move(i, -1)}
                    className={iconButton}
                  >
                    <ArrowUp aria-hidden className="size-4" />
                  </button>
                  <button
                    id={`${id}-down-${i}`}
                    type="button"
                    disabled={i === rows.length - 1}
                    aria-label={t('moveDown', { label, n: i + 1 })}
                    onClick={() => move(i, 1)}
                    className={iconButton}
                  >
                    <ArrowDown aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    disabled={phantom}
                    aria-label={t('remove', { label, n: i + 1 })}
                    onClick={() => remove(i)}
                    className={cn(iconButton, 'hover:text-danger')}
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ol>
      {disabled ? null : (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={full}
            aria-label={t('addLabel', { label })}
            onClick={() => insertAfter(rows.length - 1)}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed px-3 text-xs font-bold text-muted transition-colors hover:border-primary hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-40"
          >
            <Plus aria-hidden className="size-3.5" />
            {t('add')}
          </button>
          <span className="text-[11px] text-muted max-sm:hidden">{t('enterHint')}</span>
        </div>
      )}
      {error ? (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}

/** 실행형 원칙 편집 구역(원칙·왜·한다/하지 않는다·확인 질문·예외·영향) */
export function ActionableFields({
  draft,
  onChange,
  errors,
  disabled,
}: {
  draft: ActionableDraft
  onChange: (patch: Partial<ActionableDraft>) => void
  errors: Record<string, string>
  disabled: boolean
}) {
  const t = useTranslations('principles.editor.v2.sections')
  const need = (key: RequiredKey) => <Need required done={isFilled(draft, key)} />

  return (
    <div className="flex flex-col gap-8">
      <Section
        id="statement"
        n={1}
        title={t('statement.title')}
        guide={t('statement.guide')}
        need={need('statement')}
      >
        <TextBox
          label={t('statement.title')}
          value={draft.statement}
          max={LIMITS.statement}
          rows={2}
          large
          required
          placeholder={t('statement.placeholder')}
          error={errors['statement']}
          disabled={disabled}
          onChange={(statement) => onChange({ statement })}
        />
      </Section>

      <Section
        id="why"
        n={2}
        title={t('why.title')}
        guide={t('why.guide')}
        need={<Need required done={isFilled(draft, 'problem') && isFilled(draft, 'benefits')} />}
      >
        <TextBox
          label={t('problem.label')}
          value={draft.problem}
          max={LIMITS.problem}
          rows={3}
          required
          placeholder={t('problem.placeholder')}
          error={errors['problem']}
          disabled={disabled}
          onChange={(problem) => onChange({ problem })}
        />
        <ListField
          kind="benefits"
          label={t('benefits.label')}
          placeholder={t('benefits.placeholder')}
          items={draft.benefits}
          required
          error={errors['benefits']}
          disabled={disabled}
          onChange={(benefits) => onChange({ benefits })}
        />
      </Section>

      <Section id="practice" n={3} title={t('practice.title')} guide={t('practice.guide')} need={need('dos')}>
        <div className="grid gap-5 xl:grid-cols-2">
          <ListField
            kind="dos"
            label={t('dos.label')}
            placeholder={t('dos.placeholder')}
            items={draft.dos}
            required
            error={errors['dos']}
            disabled={disabled}
            onChange={(dos) => onChange({ dos })}
          />
          <ListField
            kind="donts"
            label={t('donts.label')}
            placeholder={t('donts.placeholder')}
            items={draft.donts}
            error={errors['donts']}
            disabled={disabled}
            onChange={(donts) => onChange({ donts })}
          />
        </div>
      </Section>

      <Section id="checks" n={4} title={t('checks.title')} guide={t('checks.guide')} need={need('checks')}>
        <ListField
          kind="checks"
          label={t('checks.label')}
          placeholder={t('checks.placeholder')}
          items={draft.checks}
          required
          error={errors['checks']}
          disabled={disabled}
          onChange={(checks) => onChange({ checks })}
        />
      </Section>

      <Section
        id="exceptions"
        n={5}
        title={t('exceptions.title')}
        guide={t('exceptions.guide')}
        need={<Need required={false} done={false} />}
        error={errors['exceptions']}
      >
        <TextBox
          label={t('exceptions.conditions')}
          value={draft.exceptions.conditions}
          max={LIMITS.conditions}
          placeholder={t('exceptions.conditionsPlaceholder')}
          disabled={disabled}
          onChange={(conditions) => onChange({ exceptions: { ...draft.exceptions, conditions } })}
        />
        <TextBox
          label={t('exceptions.process')}
          value={draft.exceptions.process}
          max={LIMITS.process}
          rows={2}
          placeholder={t('exceptions.processPlaceholder')}
          disabled={disabled}
          onChange={(process) => onChange({ exceptions: { ...draft.exceptions, process } })}
        />
      </Section>

      <Section
        id="impacts"
        n={6}
        title={t('impacts.title')}
        guide={t('impacts.guide')}
        need={need('impacts')}
        error={errors['impacts']}
      >
        <div className="grid gap-4 xl:grid-cols-3">
          {IMPACT_KEYS.map((key) => {
            const Icon = IMPACT_ICONS[key]
            return (
              <div key={key} className="relative">
                <Icon
                  aria-hidden
                  strokeWidth={1.75}
                  className="pointer-events-none absolute top-0.5 right-0 size-4 text-link"
                />
                <TextBox
                  label={t(`impacts.${key}`)}
                  value={draft.impacts[key]}
                  max={LIMITS.impact}
                  rows={3}
                  placeholder={t(`impacts.${key}Placeholder`)}
                  disabled={disabled}
                  onChange={(value) => onChange({ impacts: { ...draft.impacts, [key]: value } })}
                />
              </div>
            )
          })}
        </div>
      </Section>
    </div>
  )
}
