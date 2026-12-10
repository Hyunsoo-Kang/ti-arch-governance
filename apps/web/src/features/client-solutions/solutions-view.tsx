'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Boxes, Plus, Waypoints } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { EmptyState } from '@/shared/ui/empty-state'
import { SegmentedControl } from '@/shared/ui/motion/segmented-control'
import { SpringCheckbox } from '@/shared/ui/motion/spring-checkbox'
import { QueryError } from '@/shared/ui/query-error'
import { SectionHead } from '@/shared/ui/record'
import { SkeletonList } from '@/shared/ui/skeleton'
import type { CategoryOption } from '@/shared/ui/technology-combobox'
import { solutionQueries } from './queries'
import { SolutionEditor } from './solution-editor'
import { TransitionMatrix } from './transition-matrix'

type Solution = Schemas['ClientSolutionDto']
type PriorityFilter = 'all' | 'high' | 'medium' | 'low'

/** 064 고객사 솔루션 제약 화면: 위는 시스템별 전환 가능 범위, 아래는 솔루션 목록(누르면 편집) */
export function SolutionsView({ clientId, categories }: { clientId: string; categories: CategoryOption[] }) {
  const t = useTranslations('clientSolutions')
  const [includeRetired, setIncludeRetired] = useState(false)
  const [priority, setPriority] = useState<PriorityFilter>('all')
  const [onlyChecking, setOnlyChecking] = useState(false)
  const query = useQuery(solutionQueries.list(clientId, includeRetired))
  if (query.isPending) return <SkeletonList rows={4} />
  if (query.isError) return <QueryError query={query} />
  const data = query.data
  const systems = data.systems.map((s) => ({ id: s.id, name: s.name }))
  const shown = data.solutions.filter(
    (s) => (priority === 'all' || s.priority === priority) && (!onlyChecking || s.unknownCount > 0),
  )
  const editor = (solution: Solution | null, trigger: React.ReactNode) => (
    <SolutionEditor
      key={solution ? `${solution.id}:${solution.version}` : 'new'}
      clientId={clientId}
      solution={solution}
      systems={systems}
      categories={categories}
      canEdit={data.canEdit}
      trigger={trigger}
    />
  )
  return (
    <div className="flex flex-col gap-8">
      {!data.client.active ? (
        <Alert>{t('clientInactive')}</Alert>
      ) : !data.canEdit ? (
        <Alert>{t('readOnly')}</Alert>
      ) : null}

      <section aria-labelledby="matrix-title" className="flex flex-col gap-3">
        <SectionHead id="matrix-title" icon={Waypoints} title={t('matrix.title')} />
        <p className="text-xs text-muted">{t('matrix.lead')}</p>
        <TransitionMatrix systems={data.systems} />
      </section>

      <section aria-labelledby="list-title" className="flex flex-col gap-3">
        <SectionHead
          id="list-title"
          icon={Boxes}
          title={t('list.title')}
          meta={String(data.solutions.filter((s) => s.active).length)}
        />
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            size="sm"
            tone="soft"
            label={t('list.filterPriority')}
            value={priority}
            options={(['all', 'high', 'medium', 'low'] as const).map((value) => ({
              value,
              label: t(`priority.${value}`),
            }))}
            onChange={setPriority}
          />
          <label className="inline-flex items-center gap-2 text-sm">
            <SpringCheckbox
              label={t('list.onlyChecking')}
              checked={onlyChecking}
              onCheckedChange={setOnlyChecking}
            />
            {t('list.onlyChecking')}
          </label>
          <label className="inline-flex items-center gap-2 text-sm">
            <SpringCheckbox
              label={t('list.includeRetired')}
              checked={includeRetired}
              onCheckedChange={setIncludeRetired}
            />
            {t('list.includeRetired')}
          </label>
          {data.canEdit ? (
            <span className="ml-auto">
              {editor(
                null,
                <Button type="button" size="toolbar" className="rounded-full">
                  <Plus aria-hidden strokeWidth={2} className="size-4" />
                  {t('list.add')}
                </Button>,
              )}
            </span>
          ) : null}
        </div>
        {shown.length === 0 ? (
          <EmptyState
            compact
            className="rounded-xl border border-dashed"
            title={data.solutions.length === 0 ? t('list.empty') : t('list.emptyFiltered')}
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {shown.map((s) => (
              <li key={s.id}>
                {editor(
                  s,
                  <button
                    type="button"
                    className={cn(
                      'flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border bg-surface px-4 py-3 text-left transition-colors hover:bg-surface-2',
                      !s.active && 'opacity-60',
                    )}
                  >
                    {s.priority ? (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-black text-brand">
                        {t(`priority.${s.priority}`)}
                      </span>
                    ) : null}
                    <span className="text-sm font-bold">
                      {s.technology.name}
                      {s.productVersion ? (
                        <span className="ml-1 font-mono font-normal">{s.productVersion}</span>
                      ) : null}
                    </span>
                    {s.vendor ? <span className="text-xs text-muted">{s.vendor}</span> : null}
                    {s.activex ? (
                      <span className="rounded bg-surface-2 px-1.5 text-[11px] font-bold">
                        {t('list.activex')}
                      </span>
                    ) : null}
                    <span className="flex flex-wrap gap-1 text-[11px]">
                      {s.systems.length === 0 ? (
                        <span className="text-muted">{t('list.noSystems')}</span>
                      ) : (
                        s.systems.map((x) => (
                          <span
                            key={x.id}
                            className={cn(
                              'rounded-full px-2 py-0.5',
                              x.otherClient ? 'bg-st-rejected/10 text-st-rejected' : 'bg-surface-2',
                            )}
                          >
                            {x.name}
                            {x.otherClient ? ` · ${t('list.otherClient')}` : ''}
                          </span>
                        ))
                      )}
                    </span>
                    <span className="ml-auto flex items-center gap-2 text-[11px]">
                      {!s.active ? <span className="font-bold text-muted">{t('list.retired')}</span> : null}
                      {s.unknownCount > 0 ? (
                        <span className="rounded-full bg-st-needs/12 px-2 py-0.5 font-bold text-st-needs">
                          {t('list.unknown', { n: s.unknownCount })}
                        </span>
                      ) : null}
                    </span>
                  </button>,
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
