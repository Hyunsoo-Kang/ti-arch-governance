'use client'

import { type QueryKey, type UseQueryOptions, useMutation, useQuery } from '@tanstack/react-query'
import { GitMerge } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { CatalogDialog } from '@/shared/ui/catalog-dialog'
import type { CatalogEntry, CatalogNamespace } from './catalog-ns'
import { PickList } from './pick-list'
import { QueryError } from '@/shared/ui/query-error'

export function MergeDialog<TResult extends { items: CatalogEntry[] }, K extends QueryKey>({
  ns,
  entry,
  triggerClassName,
  search,
  detail,
  merge,
  onDone,
}: {
  ns: CatalogNamespace
  entry: TResult['items'][number]
  triggerClassName?: string
  search: (term: string) => UseQueryOptions<TResult, Error, TResult, K>
  detail: (item: TResult['items'][number]) => string
  merge: (intoId: string) => Promise<unknown>
  onDone: () => void
}) {
  const t = useTranslations(ns)
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [target, setTarget] = useState<TResult['items'][number] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const results = useQuery({ ...search(q.trim()), enabled: open && q.trim().length > 0 })
  const run = useMutation({
    mutationFn: merge,
    onSuccess: () => {
      setOpen(false)
      onDone()
    },
    onError: (cause) => setError(problem(cause)),
  })
  return (
    <CatalogDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          type="button"
          variant="ghost"
          size="toolbar"
          className={triggerClassName}
          disabled={entry.mergedInto !== null}
        >
          <GitMerge aria-hidden strokeWidth={1.75} className="size-4" />
          {t('merge')}
        </Button>
      }
      title={t('mergeTitle', { name: entry.name })}
      description={t('mergeLead')}
      descriptionClassName="text-sm leading-relaxed text-muted"
    >
      <SpringyInput label={t('mergeTarget')} size="sm" value={q} onChange={(e) => setQ(e.target.value)} />
      {results.isError ? (
        <QueryError query={results} compact />
      ) : (
        <PickList
          items={results.data?.items ?? []}
          excludeId={entry.id}
          picked={target}
          detail={detail}
          onPick={setTarget}
        />
      )}
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button
        type="button"
        disabled={!target || run.isPending}
        onClick={() => target && run.mutate(target.id)}
      >
        {t('mergeSubmit')}
      </Button>
    </CatalogDialog>
  )
}
