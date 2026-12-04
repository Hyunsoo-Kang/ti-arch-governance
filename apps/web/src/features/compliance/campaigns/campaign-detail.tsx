'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { ArrowLeft, CalendarClock, ClipboardList, Lock, Pencil, Users, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { formatKstDate } from '@/shared/lib/datetime'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { QueryError } from '@/shared/ui/query-error'
import { CampaignForm } from './campaign-form'
import { CampaignTargets } from './targets/campaign-targets'
import { liveCounts, STAGE_TONE } from './campaign-filters'
import { CampaignStatusBadge, DueLabel, ProgressStrip } from './campaign-parts'
import type { DivisionOption, TemplateOption } from './template-options'
import { complianceKeys, complianceQueries } from '../queries'
import { routes } from '@/shared/lib/routes'
import { EmptyState } from '@/shared/ui/empty-state'

type Campaign = Schemas['CampaignDto']

export function CampaignDetail({
  initial,
  divisions,
  manageable,
  templates,
  isAdmin,
}: {
  initial: Campaign
  divisions: DivisionOption[]
  manageable: DivisionOption[]
  templates: TemplateOption[]
  isAdmin: boolean
}) {
  const t = useTranslations('compliance.campaigns.detail')
  const ts = useTranslations('compliance.campaigns.stage')
  const tc = useTranslations('compliance.campaigns')
  const router = useRouter()
  const queryClient = useQueryClient()
  const query = useQuery({ ...complianceQueries.campaign(initial.id), initialData: initial })
  const campaign = query.data
  const [editing, setEditing] = useState(false)
  const divisionName = (code: string) => divisions.find((d) => d.code === code)?.name ?? code
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: complianceKeys.campaign(initial.id) })
    void queryClient.invalidateQueries({ queryKey: complianceKeys.campaigns() })
    router.refresh()
  }
  const templateLabel = campaign.template.versionNo
    ? tc('templateVersion', { name: campaign.template.name, n: campaign.template.versionNo })
    : campaign.template.name
  const { counts, total } = liveCounts(campaign.progress)
  // 이미 고른 평가표가 사용 중지됐으면 고치기 선택지에 끼워 둔다
  const templateChoices = templates.some((tpl) => tpl.id === campaign.template.id)
    ? templates
    : [
        {
          id: campaign.template.id,
          name: campaign.template.name,
          versionNo: campaign.template.versionNo ?? 0,
          items: 0,
          stages: 0,
        },
        ...templates,
      ]

  const meta = [
    { key: 'template', icon: ClipboardList, value: templateLabel },
    {
      key: 'divisions',
      icon: Users,
      value: campaign.divisionCodes.map(divisionName).join(' · '),
    },
    {
      key: 'due',
      icon: CalendarClock,
      value: <DueLabel dueOn={campaign.dueOn} status={campaign.status} />,
    },
  ] as const

  return (
    <div className="flex flex-col gap-8">
      {/* 서버가 준 값이 있어 본문은 그대로 두고, 다시 받기 실패만 위에 알린다 */}
      <QueryError query={query} compact />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={routes.compliance.campaigns()}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-foreground"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {t('back')}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <CampaignStatusBadge status={campaign.status} className="h-8 px-3 text-[13px]" />
          {campaign.canManage && campaign.status !== 'closed' ? (
            <Button
              variant="outline"
              size="toolbar"
              className="rounded-full"
              onClick={() => setEditing(true)}
            >
              <Pencil aria-hidden className="size-4" />
              {t('edit')}
            </Button>
          ) : null}
          {isAdmin && campaign.status === 'open' ? (
            <CloseCampaignButton id={campaign.id} onClosed={refresh} />
          ) : null}
        </div>
      </div>

      <dl className="grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-3">
        {meta.map(({ key: k, icon: Icon, value }, i) => (
          <div
            key={k}
            className="min-w-0 bg-background p-4 animate-in fade-in slide-in-from-bottom-1"
            style={{ animationDelay: `${i * 80}ms`, animationFillMode: 'both' }}
          >
            {/* dl 안의 div는 dt·dd만 바로 담아야 한다(axe definition-list) */}
            <dt className="flex items-center gap-2 text-[11px] font-bold tracking-wide text-muted">
              <Icon aria-hidden className="size-4 shrink-0 text-link" />
              {t(`meta.${k}`)}
            </dt>
            <dd className="mt-1 truncate pl-6 text-sm font-black text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="-mt-6 flex flex-wrap gap-x-4 text-xs text-muted">
        {campaign.startedAt ? (
          <span>
            {t('meta.started')} <span className="font-mono">{formatKstDate(campaign.startedAt)}</span>
          </span>
        ) : null}
        {campaign.closedAt ? (
          <span>
            {t('meta.closed')} <span className="font-mono">{formatKstDate(campaign.closedAt)}</span>
          </span>
        ) : null}
      </p>

      {!campaign.canManage ? <Alert>{t('readOnly')}</Alert> : null}
      {campaign.status === 'closed' ? (
        <p className="inline-flex items-center gap-1.5 text-sm font-bold text-st-superseded">
          <Lock aria-hidden className="size-4" />
          {t('closedNote')}
        </p>
      ) : null}

      {campaign.status !== 'draft' ? (
        <section aria-labelledby="campaign-progress" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="campaign-progress" className="text-lg font-black text-brand">
              {t('progressTitle')}
            </h2>
            <span className="text-xs text-muted">{t('progressCaption', { total })}</span>
          </div>
          {total === 0 ? (
            <EmptyState className="rounded-2xl border border-dashed" title={t('progressEmpty')} />
          ) : (
            <>
              <ProgressStrip progress={campaign.progress} thick />
              <ul className="flex flex-wrap gap-x-6 gap-y-2">
                {counts
                  .filter((c) => c.n > 0)
                  .map((c) => (
                    <li key={c.stage} className="flex items-baseline gap-2">
                      <span aria-hidden className={cn('size-2.5 rounded-full', STAGE_TONE[c.stage].bar)} />
                      <span className="text-xs text-muted">{ts(c.stage)}</span>
                      <span className="text-xl font-black text-foreground tabular-nums">{c.n}</span>
                    </li>
                  ))}
              </ul>
            </>
          )}
        </section>
      ) : null}

      <CampaignTargets
        key={`${campaign.status}:${JSON.stringify(campaign.targets)}`}
        campaign={campaign}
        templateLabel={templateLabel}
        divisionName={divisionName}
        onChanged={refresh}
      />

      {editing ? (
        <CampaignForm
          open={editing}
          onOpenChange={setEditing}
          campaign={campaign}
          templates={templateChoices}
          divisions={manageable}
          onSaved={(saved) => {
            queryClient.setQueryData(complianceQueries.campaign(initial.id).queryKey, saved)
            refresh()
          }}
        />
      ) : null}
    </div>
  )
}

function CloseCampaignButton({ id, onClosed }: { id: string; onClosed: () => void }) {
  const t = useTranslations('compliance.campaigns.detail')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  async function close() {
    setState('loading')
    setError(null)
    try {
      await unwrap(api.POST('/api/v1/compliance/campaigns/{id}/close', { params: { path: { id } } }))
      setState('success')
      window.setTimeout(() => {
        setOpen(false)
        setState('idle')
        onClosed()
      }, 600)
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button variant="outline" size="toolbar" className="rounded-full text-st-rejected">
          <Lock aria-hidden className="size-4" />
          {t('close')}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="text-lg font-black text-brand">{t('closeConfirmTitle')}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('cancel')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="text-sm leading-relaxed text-muted">
            {t('closeConfirmLead')}
          </Dialog.Description>
          {error ? <Alert tone="error">{error}</Alert> : null}
          <div className="flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button variant="outline" className="rounded-full">
                {t('cancel')}
              </Button>
            </Dialog.Close>
            <div className="w-32">
              <LoadingButton
                type="button"
                state={state}
                successLabel={t('closing')}
                disabled={state !== 'idle'}
                onClick={() => void close()}
              >
                {t('closeConfirm')}
              </LoadingButton>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
