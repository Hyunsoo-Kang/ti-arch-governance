'use client'

import { TITLE_MAX } from '@tig/rules'

import type { Schemas } from '@tig/api-client'
import { FilePlus2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { routes } from '@/shared/lib/routes'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Input, Textarea } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { FollowupDialog } from './followup-dialog'

type Preview = Schemas['ProposalAdrPreviewDto']

/**
 * 060 확정판 핵심 결정 → ADR 초안: 열면 미리보기를 받아 고치고, 확인해야 만든다.
 * 결정 칸은 비우고 제안에서 약속한 결정은 결정 후보로 넘긴다(권고 → ADR 초안과 같은 규칙)
 */
export function ProposalAdrDialog({
  requestId,
  decisionKey,
  release,
}: {
  requestId: string
  decisionKey: string
  /** 보고 있는 확정판. 초안을 보고 있으면 없음(서버가 최근 확정판을 쓴다) */
  release?: number | undefined
}) {
  const t = useTranslations('advisor.proposal.adr')
  const ta = useTranslations('advisor.apply')
  const problem = useProblemMessage()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)

  async function load() {
    setError(null)
    setPreview(null)
    try {
      setPreview(
        await unwrap(
          api.GET('/api/v1/advisor/requests/{id}/proposal/decisions/{key}/adr-draft-preview', {
            params: {
              path: { id: requestId, key: decisionKey },
              query: release === undefined ? {} : { release },
            },
          }),
        ),
      )
    } catch (cause) {
      setError(problem(cause))
    }
  }

  async function create() {
    if (!preview) return
    setState('loading')
    setError(null)
    // 이미 만든 ADR 목록(existing)은 보기용이라 보내지 않는다
    const body: Schemas['ProposalAdrDraftDto'] = {
      title: preview.title,
      area: preview.area,
      divisionCodes: preview.divisionCodes,
      projectCode: preview.projectCode,
      systemIds: preview.systemIds,
      context: preview.context,
      options: preview.options,
      decision: preview.decision,
      grounds: preview.grounds,
      claimKeys: preview.claimKeys,
      release: preview.release,
    }
    try {
      const created = await unwrap(
        api.POST('/api/v1/advisor/requests/{id}/proposal/decisions/{key}/adr-draft', {
          params: { path: { id: requestId, key: decisionKey } },
          body,
        }),
      )
      setState('success')
      router.push(routes.adrs.edit(created.code))
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  return (
    <FollowupDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setState('idle')
        if (next) void load()
      }}
      wide
      trigger={
        <Button type="button" variant="outline" size="sm" className="rounded-full">
          <FilePlus2 aria-hidden className="size-3.5" />
          {t('open')}
        </Button>
      }
      title={t('title', { key: decisionKey })}
      description={preview ? t('lead', { n: preview.release }) : t('loading')}
    >
      {preview ? (
        <div className="flex flex-col gap-4">
          {preview.existing.length > 0 ? (
            <Alert>{t('existing', { codes: preview.existing.map((a) => a.code).join(', ') })}</Alert>
          ) : null}
          <Field label={ta('titleField')}>
            {(props) => (
              <Input
                {...props}
                maxLength={TITLE_MAX}
                value={preview.title}
                onChange={(event) => setPreview({ ...preview, title: event.target.value })}
              />
            )}
          </Field>
          <label className="flex flex-col gap-1.5 text-sm font-bold">
            {ta('context')}
            <Textarea
              rows={6}
              maxLength={4000}
              value={preview.context}
              onChange={(event) => setPreview({ ...preview, context: event.target.value })}
              className="font-normal"
            />
          </label>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-bold">{ta('options')}</span>
            <ul className="flex flex-wrap gap-1.5">
              {preview.options.map((o, i) => (
                <li key={`${i}-${o.name}`} className="rounded-full bg-surface-2 px-3 py-1 text-xs font-bold">
                  {o.name}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-sm">
            <span className="font-bold">{t('decision')}</span>
            <span className="mt-1 block text-muted">{preview.decision}</span>
          </p>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-bold">{ta('grounds')}</span>
            {preview.grounds.length === 0 ? (
              <span className="text-xs text-muted">{ta('noGrounds')}</span>
            ) : (
              <p className="font-mono text-xs text-foreground">{preview.grounds.join(' · ')}</p>
            )}
          </div>
        </div>
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" className="rounded-full" onClick={() => setOpen(false)}>
          {ta('cancel')}
        </Button>
        <div className="w-36">
          <LoadingButton
            type="button"
            state={state}
            disabled={!preview}
            successLabel={ta('created')}
            onClick={() => void create()}
          >
            {ta('create')}
          </LoadingButton>
        </div>
      </div>
    </FollowupDialog>
  )
}
