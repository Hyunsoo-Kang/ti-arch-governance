'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Check, Sparkles } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { AREAS } from '@/shared/lib/areas'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { divisionOfProjectRef } from '@/shared/lib/project-ref'
import { Alert } from '@/shared/ui/field'
import { LetterLimit } from '@/shared/ui/motion/letter-limit'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringCheckbox } from '@/shared/ui/motion/spring-checkbox'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { ProjectSelect } from '@/shared/ui/project-select'
import { AttachmentPicker, needsConsent, type PickedAttachment } from './attachment-picker'
import { REQUIREMENT_MAX } from './advisor-constants'
import { advisorQueries } from './queries'
import type { DivisionOption } from './types'
import { UsageMeter } from './usage-meter'
import { routes } from '@/shared/lib/routes'

const AUTO = '__auto__'

/** 새 권고(007 FR-001): 요구사항·범위(비우면 AI가 제안)·관심 영역 */
export function RequestForm({
  divisions,
  initialProject = null,
}: {
  divisions: DivisionOption[]
  /** `부문/코드` — 프로젝트 허브에서 넘어온 미리 고른 프로젝트 */
  initialProject?: string | null
}) {
  const t = useTranslations('advisor.new')
  const problem = useProblemMessage()
  const router = useRouter()
  const [requirement, setRequirement] = useState('')
  const [division, setDivision] = useState<Schemas['DivisionCode'] | typeof AUTO>(
    divisions.find((d) => d.code === divisionOfProjectRef(initialProject))?.code ?? AUTO,
  )
  const [project, setProject] = useState<string | null>(initialProject)
  const [areas, setAreas] = useState<(typeof AREAS)[number][]>([])
  const [files, setFiles] = useState<PickedAttachment[]>([])
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const usage = useQuery(advisorQueries.usage())
  const left = REQUIREMENT_MAX - requirement.length
  const readyFiles = files.filter((f) => f.state === 'ready' && f.attachment)
  const ready =
    (requirement.trim().length > 0 || readyFiles.length > 0) &&
    left >= 0 &&
    !files.some((f) => f.state === 'uploading') &&
    !files.some((f) => needsConsent(f) && !f.confirmed)

  async function submit() {
    setState('loading')
    setError(null)
    try {
      const created = await unwrap(
        api.POST('/api/v1/advisor/requests', {
          body: {
            kind: 'advice',
            ...(requirement.trim() ? { requirement: requirement.trim() } : {}),
            ...(division !== AUTO ? { divisionCode: division } : {}),
            ...(project ? { projectCode: project } : {}),
            ...(areas.length > 0 ? { areas } : {}),
            ...(readyFiles.length > 0
              ? {
                  attachments: readyFiles.map((f) => ({
                    id: f.attachment?.id ?? '',
                    sendMode: f.sendMode,
                    confirmedUnmasked: f.confirmed,
                  })),
                }
              : {}),
          },
        }),
      )
      setState('success')
      router.push(routes.advisor.detail(created.id))
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  const checks = [
    { key: 'content', ok: requirement.trim().length > 0 || readyFiles.length > 0 },
    { key: 'limit', ok: left >= 0 },
    { key: 'uploads', ok: !files.some((f) => f.state === 'uploading') },
    ...(files.some(needsConsent)
      ? [{ key: 'consent', ok: !files.some((f) => needsConsent(f) && !f.confirmed) }]
      : []),
  ] as const

  return (
    <form
      className="grid w-full items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]"
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) void submit()
      }}
    >
      <div className="flex flex-col gap-8 rounded-2xl border bg-surface p-6 shadow-card sm:p-8">
        <section className="flex flex-col gap-3">
          <StepHeading
            n={1}
            htmlFor="advisor-requirement"
            title={t('requirement')}
            hint={t('requirementHint')}
          />
          <div className="group rounded-xl border bg-background transition-[border-color,box-shadow] duration-300 focus-within:border-primary focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)]">
            <textarea
              id="advisor-requirement"
              rows={12}
              value={requirement}
              maxLength={REQUIREMENT_MAX}
              onChange={(event) => setRequirement(event.target.value)}
              placeholder={t('placeholder')}
              className="block w-full resize-y rounded-t-xl bg-transparent px-4 py-3 text-sm leading-7 focus:outline-none"
            />
            <div className="flex items-center justify-end border-t border-dashed px-3 py-2">
              <LetterLimit
                used={requirement.length}
                max={REQUIREMENT_MAX}
                text={t('left', { n: left.toLocaleString() })}
              />
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <StepHeading n={2} title={t('files')} />
          <AttachmentPicker value={files} onChange={setFiles} />
        </section>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-20">
        <section className="flex flex-col gap-4 rounded-2xl border bg-surface p-5 shadow-card">
          <StepHeading n={3} title={t('scope')} hint={t('scopeHint')} />
          <SpringDropdown
            label={t('division')}
            placeholder={t('division')}
            value={division}
            options={[
              { value: AUTO, label: t('divisionAuto') },
              ...divisions.map((d) => ({ value: d.code, label: d.name })),
            ]}
            onChange={(value) => {
              setDivision(value)
              setProject(null)
            }}
          />
          {division !== AUTO ? (
            <ProjectSelect divisions={[division]} value={project} onChange={setProject} />
          ) : (
            <p className="m-rise flex gap-2 rounded-xl bg-primary/5 px-3.5 py-3 text-xs leading-relaxed text-brand">
              <Sparkles aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              {t('autoHint')}
            </p>
          )}
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-sm font-bold text-foreground">{t('areas')}</legend>
            <ul className="flex flex-col">
              {AREAS.map((a) => {
                const on = areas.includes(a)
                const toggle = () => setAreas((list) => (on ? list.filter((x) => x !== a) : [...list, a]))
                return (
                  <li
                    key={a}
                    className={cn(
                      'flex items-center gap-3 rounded-lg px-2 py-2 transition-colors',
                      on && 'bg-background',
                    )}
                  >
                    <SpringCheckbox
                      label={`${a} ${t(`areaName.${a}`)}`}
                      checked={on}
                      onCheckedChange={toggle}
                    />
                    <span aria-hidden className="pointer-events-none font-mono text-xs font-bold text-brand">
                      {a}
                    </span>
                    <span
                      aria-hidden
                      className={cn(
                        'pointer-events-none text-sm transition-colors',
                        on ? 'font-bold text-foreground' : 'text-muted',
                      )}
                    >
                      {t(`areaName.${a}`)}
                    </span>
                  </li>
                )
              })}
            </ul>
            <span className="px-2 text-xs text-muted">{t('areasHint')}</span>
          </fieldset>
        </section>

        <section className="flex flex-col gap-4 rounded-2xl border bg-surface p-5 shadow-card">
          <ul aria-label={t('check.title')} className="flex flex-col gap-2">
            {checks.map((c) => (
              <li key={c.key} className="flex items-center gap-2.5 text-xs">
                <span
                  aria-hidden
                  className={cn(
                    'grid size-4 place-items-center rounded-full transition-[background-color,transform] duration-300',
                    c.ok ? 'scale-100 bg-st-accepted text-white' : 'scale-90 border-[1.5px] border-muted/50',
                  )}
                >
                  {c.ok ? <Check className="m-ch-in size-2.5" strokeWidth={4} /> : null}
                </span>
                <span className={c.ok ? 'text-foreground' : 'text-muted'}>{t(`check.${c.key}`)}</span>
              </li>
            ))}
          </ul>
          {usage.data ? <UsageMeter used={usage.data.todayUsed} limit={usage.data.dailyLimit} /> : null}
          {error ? <Alert tone="error">{error}</Alert> : null}
          <LoadingButton
            type="submit"
            state={state}
            successLabel={t('sent')}
            disabled={!ready || state !== 'idle'}
          >
            <Sparkles aria-hidden className="size-4" />
            {t('submit')}
          </LoadingButton>
        </section>
      </aside>
    </form>
  )
}

/** 01·02·03 번호가 붙은 구역 제목. htmlFor가 있으면 제목이 입력의 이름이 된다 */
function StepHeading({
  n,
  title,
  hint,
  htmlFor,
}: {
  n: number
  title: string
  hint?: string
  htmlFor?: string
}) {
  const Title = htmlFor ? 'label' : 'h2'
  return (
    <div className="flex gap-3">
      <span aria-hidden className="pt-0.5 font-mono text-xs font-black text-brand tabular-nums">
        {String(n).padStart(2, '0')}
      </span>
      <div className="flex flex-col gap-1">
        <Title {...(htmlFor ? { htmlFor } : {})} className="text-sm font-black text-brand">
          {title}
        </Title>
        {hint ? <p className="text-xs leading-relaxed text-muted">{hint}</p> : null}
      </div>
    </div>
  )
}
