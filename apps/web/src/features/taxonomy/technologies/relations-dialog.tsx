'use client'

import { useMutation, useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Link2, Plus, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { CatalogDialog } from '@/shared/ui/catalog-dialog'
import { PickList } from '../catalog/pick-list'
import { taxonomyQueries } from '../queries'
import { EmptyState } from '@/shared/ui/empty-state'
import { QueryError } from '@/shared/ui/query-error'

type Tech = Schemas['TechnologyDto']
type Kind = Schemas['TechnologyRelationDto']['kind']
const KINDS: readonly Kind[] = ['runs_on', 'provided_by', 'implements', 'succeeds']
const TARGET_LIMIT = 6

export function RelationsDialog({ tech, onDone }: { tech: Tech; onDone: () => void }) {
  const t = useTranslations('taxonomy.technology.relations')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<Kind>('runs_on')
  const [q, setQ] = useState('')
  const [target, setTarget] = useState<Tech | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const current = useQuery({ ...taxonomyQueries.technology(tech.id), enabled: open })
  const results = useQuery({
    ...taxonomyQueries.technologySearch('relation-target', q.trim(), TARGET_LIMIT),
    enabled: open && q.trim().length > 0,
  })
  const relations = current.data?.relations ?? tech.relations
  const done = () => {
    setError(null)
    void current.refetch()
    onDone()
  }
  const add = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/api/v1/technologies/{id}/relations', {
          params: { path: { id: tech.id } },
          body: { toId: target?.id ?? '', kind, versionNote: note.trim() || null },
        }),
      ),
    onSuccess: () => {
      setTarget(null)
      setQ('')
      setNote('')
      done()
    },
    onError: (cause) => setError(problem(cause)),
  })
  const remove = useMutation({
    mutationFn: (relationId: string) =>
      unwrap(
        api.DELETE('/api/v1/technologies/{id}/relations/{relationId}', {
          params: { path: { id: tech.id, relationId } },
        }),
      ),
    onSuccess: done,
    onError: (cause) => setError(problem(cause)),
  })
  return (
    <CatalogDialog
      open={open}
      onOpenChange={setOpen}
      size="lg"
      trigger={
        <Button
          type="button"
          variant="ghost"
          size="toolbar"
          className="shrink-0 whitespace-nowrap"
          disabled={tech.mergedInto !== null}
        >
          <Link2 aria-hidden strokeWidth={1.75} className="size-4" />
          {t('button')}
          {/* 건수가 없어도 자리를 잡아 행마다 버튼 위치가 맞게 한다 */}
          <span className="inline-block w-4 text-left text-xs text-muted tabular-nums">
            {tech.relations.length > 0 ? tech.relations.length : ''}
          </span>
        </Button>
      }
      title={t('title', { name: tech.name })}
      closeLabel={t('close')}
      description={t('lead')}
      descriptionClassName="text-sm leading-relaxed text-muted"
    >
      {relations.length === 0 ? (
        <EmptyState compact className="rounded-xl border border-dashed" title={t('empty')} />
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border bg-background">
          {relations.map((r) => (
            <li key={r.id} className="flex items-center gap-2 px-3 py-2 text-sm">
              <span className="w-16 shrink-0 text-xs text-muted">{t(r.direction)}</span>
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">
                {t(`kinds.${r.kind}`)}
              </span>
              <span className="min-w-0 truncate font-medium">{r.technology.name}</span>
              {r.versionNote ? <span className="truncate text-xs text-muted">{r.versionNote}</span> : null}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="ml-auto"
                aria-label={t('remove', { name: r.technology.name })}
                disabled={remove.isPending}
                onClick={() => remove.mutate(r.id)}
              >
                <Trash2 aria-hidden className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-3 border-t pt-4">
        <SpringDropdown
          size="sm"
          label={t('kind')}
          placeholder=""
          value={kind}
          options={KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) }))}
          onChange={setKind}
        />
        <SpringyInput label={t('target')} size="sm" value={q} onChange={(e) => setQ(e.target.value)} />
        {q.trim() && results.isError ? (
          <QueryError query={results} compact />
        ) : q.trim() ? (
          <PickList
            items={results.data?.items ?? []}
            excludeId={tech.id}
            picked={target}
            detail={(r) => r.defaultCategory.label}
            onPick={setTarget}
          />
        ) : null}
        <SpringyInput
          label={t('note')}
          size="sm"
          value={note}
          maxLength={100}
          placeholder={t('notePlaceholder')}
          onChange={(e) => setNote(e.target.value)}
        />
        {error ? <Alert tone="error">{error}</Alert> : null}
        <Button type="button" disabled={!target || add.isPending} onClick={() => add.mutate()}>
          <Plus aria-hidden className="size-4" />
          {t('add')}
        </Button>
      </div>
    </CatalogDialog>
  )
}
