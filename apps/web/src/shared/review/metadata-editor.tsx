'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { ProjectSelect } from '@/shared/ui/project-select'
import { TagInput } from '@/shared/ui/tag-input'
import { sharedQueries } from '@/shared/lib/query/shared-queries'
import { projectRefOf } from '@/shared/lib/project-ref'
import { routes } from '@/shared/lib/routes'
import { QueryError } from '@/shared/ui/query-error'

type Detail = Pick<Schemas['PrincipleDetailDto'], 'code' | 'etag' | 'terms' | 'tags'>

type ProjectRef = { code: string; name: string; division: string } | null

/** `project`를 주면(ADR·리뷰) 프로젝트 칩과 고르기도 나온다 */
export function MetadataEditor({
  detail,
  editable,
  project,
}: {
  detail: Detail
  editable: boolean
  project?: { current: ProjectRef; divisions: readonly string[] }
}) {
  const t = useTranslations('principles.metadata')
  const problem = useProblemMessage()
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [termIds, setTermIds] = useState(detail.terms.map((x) => x.id))
  const [tags, setTags] = useState(detail.tags.map((x) => x.name))
  const currentKey = project?.current ? projectRefOf(project.current) : null
  const [projectKey, setProjectKey] = useState<string | null>(currentKey)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const terms = useQuery({ ...sharedQueries.termsByScheme('tech_category'), enabled: editing })

  async function save() {
    setBusy(true)
    setError(null)
    try {
      await unwrap(
        api.PATCH('/api/v1/artifacts/{code}/metadata', {
          params: { path: { code: detail.code }, header: { 'If-Match': detail.etag } },
          body: {
            termIds,
            tags,
            ...(project && projectKey !== currentKey ? { projectCode: projectKey } : {}),
          },
        }),
      )
      setEditing(false)
      router.refresh()
    } catch (cause) {
      setError(problem(cause))
    } finally {
      setBusy(false)
    }
  }

  if (!editing)
    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-1.5">
          {project?.current ? (
            <a
              href={routes.projects.list(project.current.code)}
              className="rounded-full bg-action/10 px-2.5 py-0.5 text-xs font-bold text-action hover:underline"
            >
              {t('projectChip', { name: project.current.name })}
            </a>
          ) : null}
          {detail.terms.map((term) => (
            <span
              key={term.id}
              className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary"
            >
              {term.label}
            </span>
          ))}
          {detail.tags.map((tag) => (
            <span
              key={tag.id}
              className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-bold text-muted"
            >
              #{tag.name}
            </span>
          ))}
          {detail.terms.length + detail.tags.length === 0 && !project?.current ? (
            <span className="text-xs text-muted">{t('none')}</span>
          ) : null}
        </div>
        {editable ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="self-start"
            onClick={() => setEditing(true)}
          >
            {t('edit')}
          </Button>
        ) : null}
      </div>
    )

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-background p-3">
      <QueryError query={terms} compact />
      <div role="group" aria-label={t('terms')} className="flex flex-wrap gap-1.5">
        {(terms.data ?? [])
          .filter((term) => term.parentId === null)
          .map((term) => {
            const on = termIds.includes(term.id)
            return (
              <button
                key={term.id}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  setTermIds((ids) => (on ? ids.filter((id) => id !== term.id) : [...ids, term.id]))
                }
                className={cn(
                  'h-8 rounded-full border px-3 text-xs font-bold transition-colors',
                  on ? 'border-primary bg-primary/10 text-brand' : 'text-muted hover:text-foreground',
                )}
              >
                {term.label}
              </button>
            )
          })}
      </div>
      <TagInput value={tags} onChange={setTags} label={t('tags')} />
      {project ? (
        <ProjectSelect size="sm" divisions={project.divisions} value={projectKey} onChange={setProjectKey} />
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex gap-2">
        <Button type="button" size="sm" disabled={busy} onClick={() => void save()}>
          {t('save')}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
          {t('cancel')}
        </Button>
      </div>
      <p className="text-xs text-muted">{t('hint')}</p>
    </div>
  )
}
