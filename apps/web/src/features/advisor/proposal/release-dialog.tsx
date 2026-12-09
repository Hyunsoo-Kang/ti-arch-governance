'use client'

import { useQueryClient } from '@tanstack/react-query'
import { BadgeCheck } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Textarea } from '@/shared/ui/field'
import { SpringCheckbox } from '@/shared/ui/motion/spring-checkbox'
import { advisorKeys } from '../queries'
import { FollowupDialog } from './followup-dialog'
import { FOLLOWUP_MAX } from './followup-ui'

export const WARNING_KEYS = [
  'openAssumptions',
  'openQuestions',
  'unmet',
  'conflicts',
  'failedSections',
] as const
type Warnings = Record<(typeof WARNING_KEYS)[number], number>

const warningsOf = (e: unknown): Warnings | null => {
  if (!(e instanceof ApiError) || e.code !== 'conflict') return null
  const w = e.problem?.['warnings']
  return w && typeof w === 'object' ? (w as Warnings) : null
}

/**
 * 056 확정: 지금 초안을 v1, v2…로 고정한다. 반영 대기·쓰는 장이 있으면 막히고,
 * 미확인 가정·미대응 같은 경고가 있으면 보여 주고 확인을 받는다
 */
export function ReleaseDialog({
  requestId,
  next,
  blocked,
  onReleased,
}: {
  requestId: string
  next: number
  blocked: string | null
  onReleased: (number: number) => void
}) {
  const t = useTranslations('advisor.proposal.followup')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [warnings, setWarnings] = useState<Warnings | null>(null)
  const [acknowledged, setAcknowledged] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function reset(nextOpen: boolean) {
    if (nextOpen) {
      setNote('')
      setWarnings(null)
      setAcknowledged(false)
      setError(null)
    }
    setOpen(nextOpen)
  }

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      const release = await unwrap(
        api.POST('/api/v1/advisor/requests/{id}/proposal/releases', {
          params: { path: { id: requestId } },
          body: { ...(note.trim() ? { note: note.trim() } : {}), acknowledgedWarnings: acknowledged },
        }),
      )
      await client.invalidateQueries({ queryKey: advisorKeys.proposal(requestId) })
      setOpen(false)
      onReleased(release.number)
    } catch (e) {
      const found = warningsOf(e)
      if (found) setWarnings(found)
      else setError(problem(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <FollowupDialog
      open={open}
      onOpenChange={reset}
      title={t('release.title', { n: next })}
      description={t('release.description')}
      trigger={
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-full"
          disabled={blocked !== null}
        >
          <BadgeCheck aria-hidden className="size-3.5" />
          {t('release.open')}
        </Button>
      }
    >
      <Field label={t('release.note')}>
        {(field) => (
          <Textarea
            {...field}
            rows={3}
            maxLength={FOLLOWUP_MAX.release}
            value={note}
            placeholder={t('release.notePlaceholder')}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </Field>
      {warnings ? (
        <section className="flex flex-col gap-2 rounded-xl bg-st-needs/10 p-4 text-sm text-st-needs">
          <h3 className="font-black">{t('release.warnings')}</h3>
          <ul className="flex flex-col gap-1">
            {WARNING_KEYS.filter((k) => warnings[k] > 0).map((k) => (
              <li key={k}>· {t(`release.warning.${k}`, { n: warnings[k] })}</li>
            ))}
          </ul>
          <label className="mt-1 flex items-center gap-2.5 font-bold">
            <SpringCheckbox
              label={t('release.acknowledge')}
              checked={acknowledged}
              onCheckedChange={setAcknowledged}
            />
            {t('release.acknowledge')}
          </label>
        </section>
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
          {t('close')}
        </Button>
        <Button
          type="button"
          disabled={busy || (warnings !== null && !acknowledged)}
          onClick={() => void submit()}
        >
          <BadgeCheck aria-hidden className="size-4" />
          {t('release.submit', { n: next })}
        </Button>
      </div>
    </FollowupDialog>
  )
}
