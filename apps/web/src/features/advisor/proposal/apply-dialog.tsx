'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Textarea } from '@/shared/ui/field'
import { SpringCheckbox } from '@/shared/ui/motion/spring-checkbox'
import { Skeleton } from '@/shared/ui/skeleton'
import { advisorKeys } from '../queries'
import { FollowupDialog, ItemStatusChip } from './followup-dialog'
import { APPLY_SECTIONS_MAX, FOLLOWUP_MAX } from './followup-ui'

/** 055 변경 반영: 반영 대기 항목이 걸린 장을 골라 새 판으로 다시 쓴다 */
export function ApplyDialog({ requestId, pending }: { requestId: string; pending: number }) {
  const t = useTranslations('advisor.proposal.followup')
  const [open, setOpen] = useState(false)
  return (
    <FollowupDialog
      open={open}
      onOpenChange={setOpen}
      wide
      title={t('apply.title')}
      description={t('apply.description')}
      trigger={
        <Button type="button" size="sm" className="rounded-full">
          <Sparkles aria-hidden className="size-3.5" />
          {t('apply.open', { n: pending })}
        </Button>
      }
    >
      {open ? <ApplyForm requestId={requestId} onDone={() => setOpen(false)} /> : null}
    </FollowupDialog>
  )
}

function ApplyForm({ requestId, onDone }: { requestId: string; onDone: () => void }) {
  const t = useTranslations('advisor.proposal.followup')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const preview = useQuery({
    queryKey: ['advisor-proposal-apply', requestId],
    staleTime: 0,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/advisor/requests/{id}/proposal/apply-preview', {
          params: { path: { id: requestId } },
        }),
      ),
  })
  const [chosen, setChosen] = useState<string[] | null>(null)
  const [instruction, setInstruction] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (preview.isPending) return <Skeleton className="h-40 rounded-xl" />
  if (!preview.data) return <Alert tone="error">{problem(preview.error)}</Alert>
  const p = preview.data
  const sections = chosen ?? p.suggested
  const titles = new Map(p.sections.map((s) => [s.key, s.title]))
  const toggle = (key: string) =>
    setChosen(sections.includes(key) ? sections.filter((k) => k !== key) : [...sections, key])

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      await unwrap(
        api.POST('/api/v1/advisor/requests/{id}/proposal/apply', {
          params: { path: { id: requestId } },
          body: { sections, ...(instruction.trim() ? { instruction: instruction.trim() } : {}) },
        }),
      )
      await client.invalidateQueries({ queryKey: advisorKeys.proposal(requestId) })
      onDone()
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-black">{t('apply.items')}</h3>
        <ul className="flex flex-col gap-2">
          {p.items.map((i) => (
            <li key={i.key} className="rounded-xl border bg-background px-3 py-2.5 text-sm leading-relaxed">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-black text-muted">{i.key}</span>
                <ItemStatusChip status={i.status} label={t(`status.${i.status as 'open'}`)} />
                <span className="text-xs text-muted">
                  {i.sections.length > 0
                    ? i.sections.map((k) => titles.get(k) ?? k).join(' · ')
                    : t('apply.noSection')}
                </span>
              </p>
              <p className="mt-1 text-muted">{i.text}</p>
              {i.content ? <p className="mt-1 font-bold">→ {i.content}</p> : null}
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-black">
          {t('apply.sections')}{' '}
          <span className="font-normal text-muted tabular-nums">
            {sections.length}/{APPLY_SECTIONS_MAX}
          </span>
        </h3>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {p.sections.map((s) => (
            <li key={s.key} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm">
              <SpringCheckbox
                label={s.title}
                checked={sections.includes(s.key)}
                disabled={!sections.includes(s.key) && sections.length >= APPLY_SECTIONS_MAX}
                onCheckedChange={() => toggle(s.key)}
              />
              <span className="min-w-0 truncate font-bold">{s.title}</span>
              {p.suggested.includes(s.key) ? (
                <span className="ml-auto shrink-0 text-[11px] font-bold text-st-needs">
                  {t('apply.linked')}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">{t('apply.sectionsHint')}</p>
      </section>
      <Field label={t('apply.instruction')}>
        {(field) => (
          <Textarea
            {...field}
            rows={3}
            maxLength={FOLLOWUP_MAX.instruction}
            value={instruction}
            placeholder={t('apply.instructionPlaceholder')}
            onChange={(e) => setInstruction(e.target.value)}
          />
        )}
      </Field>
      {p.writing ? <Alert tone="error">{t('apply.writing')}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('close')}
        </Button>
        <Button
          type="button"
          disabled={busy || p.writing || p.items.length === 0}
          onClick={() => void submit()}
        >
          <Sparkles aria-hidden className="size-4" />
          {sections.length > 0 ? t('apply.submit', { n: sections.length }) : t('apply.submitNoSection')}
        </Button>
      </div>
    </>
  )
}
