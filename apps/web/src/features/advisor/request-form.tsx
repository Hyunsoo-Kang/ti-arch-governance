'use client'

import { useQuery } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { ProjectSelect } from '@/shared/ui/project-select'
import { AttachmentPicker, needsConsent, type PickedAttachment } from './attachment-picker'

const MAX = 30_000
const AUTO = '__auto__'
const AREAS = ['AA', 'TA', 'DA'] as const
type DivisionCode = 'COMMON' | 'FIN' | 'AIR' | 'LOG' | 'MOB'

/** 새 권고(007 FR-001): 요구사항·범위(비우면 AI가 제안)·관심 영역 */
export function RequestForm({ divisions }: { divisions: { code: string; name: string }[] }) {
  const t = useTranslations('advisor.new')
  const problem = useProblemMessage()
  const router = useRouter()
  const [requirement, setRequirement] = useState('')
  const [division, setDivision] = useState<string>(AUTO)
  const [project, setProject] = useState<string | null>(null)
  const [areas, setAreas] = useState<(typeof AREAS)[number][]>([])
  const [files, setFiles] = useState<PickedAttachment[]>([])
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const usage = useQuery({
    queryKey: ['advisor-usage'],
    queryFn: () => unwrap(api.GET('/api/v1/advisor/requests', { params: { query: { limit: 1 } } })),
  })
  const left = MAX - requirement.length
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
            ...(division !== AUTO ? { divisionCode: division as DivisionCode } : {}),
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
      router.push(`/advisor/${created.id}`)
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  return (
    <form
      className="flex w-full flex-col gap-6 rounded-2xl border bg-surface p-6 shadow-card"
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) void submit()
      }}
    >
      <label className="flex flex-col gap-2">
        <span className="text-sm font-black text-brand">{t('requirement')}</span>
        <span className="text-xs text-muted">{t('requirementHint')}</span>
        <textarea
          rows={12}
          value={requirement}
          maxLength={MAX}
          onChange={(event) => setRequirement(event.target.value)}
          placeholder={t('placeholder')}
          className="w-full resize-y rounded-xl border bg-background px-4 py-3 text-sm leading-7 focus:border-primary focus:outline-none"
        />
        <span
          className={cn('self-end text-xs tabular-nums', left < 500 ? 'text-danger' : 'text-muted')}
          aria-live="polite"
        >
          {t('left', { n: left.toLocaleString() })}
        </span>
      </label>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-black text-brand">{t('files')}</span>
        <AttachmentPicker value={files} onChange={setFiles} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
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
          <p className="self-end rounded-xl border border-dashed px-4 py-3 text-xs leading-relaxed text-muted">
            {t('autoHint')}
          </p>
        )}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-black text-brand">{t('areas')}</legend>
        <div className="flex gap-2">
          {AREAS.map((a) => {
            const on = areas.includes(a)
            return (
              <button
                key={a}
                type="button"
                aria-pressed={on}
                onClick={() => setAreas((list) => (on ? list.filter((x) => x !== a) : [...list, a]))}
                className={cn(
                  'h-9 rounded-full border px-4 text-sm font-bold transition-colors',
                  on
                    ? 'border-primary bg-primary/10 text-brand'
                    : 'bg-background text-muted hover:text-foreground',
                )}
              >
                {a}
              </button>
            )
          })}
        </div>
      </fieldset>

      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-muted tabular-nums">
          {usage.data ? t('usage', { used: usage.data.todayUsed, limit: usage.data.dailyLimit }) : ''}
        </span>
        <div className="w-44">
          <LoadingButton
            type="submit"
            state={state}
            successLabel={t('sent')}
            disabled={!ready || state !== 'idle'}
          >
            <Sparkles aria-hidden className="size-4" />
            {t('submit')}
          </LoadingButton>
        </div>
      </div>
    </form>
  )
}
