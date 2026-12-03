'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { Alert } from '@/shared/ui/field'
import { SkeletonList } from '@/shared/ui/skeleton'
import { complianceQueries } from '../queries'
import { ItemsEditor, itemsDraftOf } from './template-items'

export function HistoryTab({ template }: { template: Schemas['TemplateDto'] }) {
  const t = useTranslations('compliance.admin.history')
  const tv = useTranslations('compliance.admin')
  const problem = useProblemMessage()
  const versions = [...template.versions].sort((a, b) => b.versionNo - a.versionNo)
  const [picked, setPicked] = useState(template.version.versionNo)
  const version = useQuery(complianceQueries.templateVersion(template.id, picked))
  return (
    <div className="grid gap-6 md:grid-cols-[12rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-3">
        <h3 className="text-xs font-black text-brand">{t('title')}</h3>
        <ol className="relative flex flex-col gap-1">
          <span aria-hidden className="absolute top-3 bottom-3 left-[11px] w-0.5 bg-surface-2" />
          {versions.map((v) => {
            const on = v.versionNo === picked
            return (
              <li key={v.versionNo} className="relative">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked(v.versionNo)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl p-1.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                    on ? 'bg-background shadow' : 'hover:bg-background/60',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'relative z-10 size-3.5 shrink-0 rounded-full border-2 transition-all duration-300',
                      on ? 'scale-125 border-primary bg-primary' : 'border-muted/50 bg-surface',
                    )}
                  />
                  <span className="font-mono text-sm font-black text-foreground">
                    {tv('version', { n: v.versionNo })}
                  </span>
                  <span className="ml-auto font-mono text-[11px] text-muted">
                    {formatKstDate(v.createdAt)}
                  </span>
                  {v.versionNo === template.version.versionNo ? (
                    <span className="rounded-full bg-primary/10 px-1.5 text-[10px] font-black text-brand">
                      {t('current')}
                    </span>
                  ) : null}
                </button>
              </li>
            )
          })}
        </ol>
        <p className="text-xs text-muted">{t('lineVersion', { n: template.approvalLine.versionNo })}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        {version.isPending ? (
          <SkeletonList rows={4} itemClassName="h-16 p-3" />
        ) : version.error ? (
          <Alert tone="error">{problem(version.error)}</Alert>
        ) : (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-black text-brand">
                {t('viewing', { n: version.data.version.versionNo })}
              </h3>
              <span className="text-xs text-muted">
                {t('threshold', { value: version.data.version.passThreshold / 10 })}
              </span>
            </div>
            <ItemsEditor
              key={version.data.version.versionNo}
              items={itemsDraftOf(version.data.version)}
              disabled
              onChange={() => undefined}
            />
          </>
        )}
      </div>
    </div>
  )
}
