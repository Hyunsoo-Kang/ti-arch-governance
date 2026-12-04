'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Plus, ShieldAlert } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { Button } from '@/shared/ui/button'
import { SkeletonList } from '@/shared/ui/skeleton'
import { reviewKeys, reviewQueries } from '../queries'
import { type FindingPrefill, FindingFormDialog } from './finding-form'
import { FindingRow } from './finding-row'
import { actionsFor, bySeverityThenNo, groundOfCitation, groupOf, GROUPS } from './finding-rules'
import { SeverityMeter } from './severity-meter'
import { EmptyState } from '@/shared/ui/empty-state'
import { QueryError } from '@/shared/ui/query-error'

type Finding = Schemas['FindingDto']
type Conflict = Schemas['ReviewConflictDto']

export function FindingsPanel({
  code,
  systemId,
  ownerId,
  meId,
  reviewerIds,
  canAdd,
  items,
  technologies,
}: {
  code: string
  systemId: string
  ownerId: string
  meId: string
  reviewerIds: string[]
  canAdd: boolean
  items: Schemas['ChecklistItemDto'][]
  technologies: { id: string; name: string }[]
}) {
  const technologyName = (id: string) => technologies.find((x) => x.id === id)?.name ?? id
  const t = useTranslations('reviews.findings')
  const tg = useTranslations('reviews.findings.group')
  const router = useRouter()
  const queryClient = useQueryClient()
  const focus = Number(useSearchParams().get('finding'))
  const [form, setForm] = useState<{ finding: Finding | null; prefill: FindingPrefill | null } | null>(null)
  const list = useQuery(reviewQueries.findings(code))
  const readiness = useQuery({ ...reviewQueries.readiness(code), enabled: canAdd })
  const findings = list.data ?? []
  const isReviewer = reviewerIds.includes(meId)
  const cited = new Set(findings.flatMap((f) => f.grounds.map((g) => g.label)))
  const candidates = (readiness.data?.conflicts ?? []).filter((c) => !cited.has(c.citation))

  useEffect(() => {
    if (!focus || !list.data) return
    document.getElementById(`finding-${focus}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [focus, list.data])

  const saved = (finding: Finding) => {
    queryClient.setQueryData<Finding[]>(reviewKeys.findings(code), (prev) => {
      const rest = (prev ?? []).filter((f) => f.no !== finding.no)
      return [...rest, finding].sort((a, b) => a.no - b.no)
    })
    void queryClient.invalidateQueries({ queryKey: reviewKeys.findings(code) })
    router.refresh()
  }

  const fromConflict = (c: Conflict) => {
    const ground = groundOfCitation(c.citation)
    setForm({
      finding: null,
      prefill: {
        title: t('conflictTitle', { technology: technologyName(c.technologyId), level: c.level }),
        severity: 'high',
        grounds: ground ? [ground] : [],
      },
    })
  }

  return (
    <section
      aria-labelledby="findings-title"
      className="flex flex-col gap-5 rounded-2xl border bg-surface p-5"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="findings-title" className="text-base font-black text-brand">
          {t('title')}
        </h2>
        <SeverityMeter findings={findings} />
        {canAdd ? (
          <Button
            type="button"
            size="sm"
            className="ml-auto rounded-full"
            onClick={() => setForm({ finding: null, prefill: null })}
          >
            <Plus aria-hidden className="size-4" />
            {t('add')}
          </Button>
        ) : null}
      </div>

      {canAdd && candidates.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-xl border border-dashed border-st-rejected/40 bg-st-rejected/5 p-3">
          <p className="inline-flex items-center gap-1.5 text-xs font-black text-st-rejected">
            <ShieldAlert aria-hidden className="size-4" />
            {t('candidates')}
          </p>
          <ul className="flex flex-col gap-1.5">
            {candidates.map((c) => (
              <li
                key={`${c.technologyId}:${c.citation}`}
                className="flex flex-wrap items-center gap-2 text-sm"
              >
                <span className="font-bold">{technologyName(c.technologyId)}</span>
                <span className="text-xs text-muted">
                  {c.citation} · {c.versionLabel}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="ml-auto h-7 rounded-full text-xs"
                  onClick={() => fromConflict(c)}
                >
                  {t('fromConflict')}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {list.isPending ? (
        <SkeletonList rows={3} itemClassName="h-20" />
      ) : list.isError ? (
        <QueryError query={list} compact />
      ) : findings.length === 0 ? (
        <EmptyState compact variant="done" className="rounded-xl border border-dashed" title={t('empty')} />
      ) : (
        GROUPS.map((group) => {
          const rows = findings.filter((f) => groupOf(f) === group).sort(bySeverityThenNo)
          if (rows.length === 0) return null
          return (
            <div key={group} className="flex flex-col gap-2">
              <h3 className="flex items-center gap-2 text-xs font-black tracking-wide text-muted">
                {tg(group)}
                <span className="rounded-full bg-surface-2 px-2 py-0.5 tabular-nums">{rows.length}</span>
              </h3>
              <ul className="flex flex-col gap-2">
                {rows.map((f) => (
                  <FindingRow
                    key={f.no}
                    code={code}
                    finding={f}
                    focused={f.no === focus}
                    items={items}
                    actions={actionsFor(f, meId, isReviewer)}
                    editable={f.status === 'open' && (f.createdBy.id === meId || isReviewer)}
                    onEdit={() => setForm({ finding: f, prefill: null })}
                    onSaved={saved}
                  />
                ))}
              </ul>
            </div>
          )
        })
      )}

      {form ? (
        <FindingFormDialog
          key={form.finding?.no ?? 'new'}
          code={code}
          systemId={systemId}
          ownerId={ownerId}
          items={items}
          finding={form.finding}
          prefill={form.prefill}
          open
          onOpenChange={(open) => (open ? undefined : setForm(null))}
          onDone={(finding) => {
            setForm(null)
            saved(finding)
          }}
        />
      ) : null}
    </section>
  )
}
