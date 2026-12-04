'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Send, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { type ReactNode, useCallback, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { ConflictDialog } from '@/shared/review/conflict-dialog'
import { MarkdownField } from '@/shared/review/markdown-field'
import { useAutosave } from '@/shared/review/use-autosave'
import { Button } from '@/shared/ui/button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { type CategoryOption, TechnologyCombobox } from '@/shared/ui/technology-combobox'
import { ChecklistAnswers } from '../checklist-answers'
import { LinkListEditor } from '../link-list-editor'
import { ReadinessPanel } from '../readiness-panel'
import { ReviewStatusBadge } from '../review-badges'
import { ReviewGroundsPicker } from '../review-grounds-picker'
import { reviewKeys, reviewQueries } from '../queries'
import { StageRequestDialog } from '../stage-request-dialog'
import { routes } from '@/shared/lib/routes'
import { bodyOf, type Draft, draftOf, SUMMARY_MAX, TECHNOLOGIES_MAX, TITLE_MAX } from './review-draft'
import { SaveIndicator } from '@/shared/review/save-indicator'
import { QueryError } from '@/shared/ui/query-error'

type Version = Schemas['ReviewVersionDto']

export function ReviewEditor({
  initial,
  systemId,
  gateName,
  systemName,
  canRequest,
  categories,
  aiCheck,
}: {
  initial: Version
  systemId: string
  gateName: string
  systemName: string
  canRequest: boolean
  categories: CategoryOption[]
  /** AI 점검 패널 자리(app 계층이 끼운다) */
  aiCheck?: (ctx: {
    target: string
    editable: boolean
    addGround: (citation: string) => boolean
  }) => ReactNode
}) {
  const t = useTranslations('reviews.editor')
  const router = useRouter()
  const queryClient = useQueryClient()
  const [version, setVersion] = useState(initial)
  const [draft, setDraft] = useState<Draft>(() => draftOf(initial))
  const [conflict, setConflict] = useState<Version | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const etag = useRef(initial.etag)
  const path = { code: initial.code, versionNo: initial.versionNo }
  const editable = version.editable

  const readiness = useQuery({ ...reviewQueries.readiness(initial.code), enabled: editable })

  const patch = useCallback(
    async (value: Draft, ifMatch = etag.current) => {
      const next = await unwrap(
        api.PUT('/api/v1/reviews/{code}/versions/{versionNo}', {
          params: { path, header: { 'If-Match': ifMatch } },
          body: bodyOf(value),
        }),
      )
      etag.current = next.etag
      setVersion(next)
      setFieldErrors({})
      void queryClient.invalidateQueries({ queryKey: reviewKeys.readiness(initial.code) })
      return next
    },
    [initial.code, initial.versionNo],
  )

  const save = useCallback(
    async (value: Draft) => {
      try {
        await patch(value)
      } catch (error) {
        if (error instanceof ApiError && error.code === 'conflict') {
          setConflict(
            await unwrap(api.GET('/api/v1/reviews/{code}/versions/{versionNo}', { params: { path } })),
          )
        } else if (error instanceof ApiError && error.code === 'validation') {
          setFieldErrors(
            Object.fromEntries((error.problem?.errors ?? []).map((e) => [e.field, e.message] as const)),
          )
        }
        throw error
      }
    },
    [patch],
  )

  const beacon = useCallback(
    (value: Draft) => {
      void fetch(`/api/v1/reviews/${initial.code}/versions/${initial.versionNo}`, {
        method: 'PUT',
        keepalive: true,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'If-Match': etag.current },
        body: JSON.stringify(bodyOf(value)),
      })
    },
    [initial.code, initial.versionNo],
  )

  const { state, flush, markSaved } = useAutosave({
    value: draft,
    save,
    onBeforeUnload: beacon,
    enabled: editable && draft.title.trim().length > 0,
  })
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const problems = readiness.data?.problems ?? []
  const flagged = new Set(problems.flatMap((p) => p.itemNos ?? []))
  const conflicted = new Set((readiness.data?.conflicts ?? []).map((c) => c.technologyId))
  const otherErrors = Object.entries(fieldErrors).filter(([field]) => !['title', 'summary'].includes(field))

  return (
    <div className="flex w-full flex-col gap-8">
      <div className="sticky top-16 z-20 flex flex-wrap items-center gap-3 border-b bg-background/90 py-3 backdrop-blur">
        <span className="font-mono text-sm font-bold text-brand">
          {`${version.code}@v${version.versionNo}`}
        </span>
        <ReviewStatusBadge status={version.status} />
        <span className="text-xs font-bold text-muted">
          {systemName} · {gateName}
        </span>
        <SaveIndicator area="reviews" state={state} />
        <span className="ml-auto flex items-center gap-2">
          {canRequest && editable ? (
            <StageRequestDialog
              code={version.code}
              versionNo={version.versionNo}
              etag={etag.current}
              beforeOpen={flush}
              onDone={() => router.push(routes.reviews.detail(version.code))}
              trigger={
                <Button type="button" size="sm" disabled={problems.length > 0} className="rounded-full">
                  <Send aria-hidden className="size-4" />
                  {t('request')}
                </Button>
              }
            />
          ) : null}
        </span>
      </div>

      {aiCheck?.({
        target: `${version.code}@v${version.versionNo}`,
        editable,
        addGround: (citation) => {
          const match = /^(\S+)@v(\d+)(?: #(\d+))?$/.exec(citation)
          if (!match?.[1] || !match[2]) return false
          const [, code, n, item] = match
          if (draft.grounds.some((g) => g.label === citation)) return false
          set('grounds', [
            ...draft.grounds,
            {
              code,
              versionNo: Number(n),
              ...(item ? { itemNo: Number(item) } : {}),
              label: citation,
              title: null,
              retired: false,
            },
          ])
          return true
        },
      })}

      {!editable ? (
        <p role="alert" className="rounded-2xl border bg-surface p-4 text-sm text-muted">
          {version.status === 'in_review' ? t('lockedReview') : t('readOnly')}
        </p>
      ) : null}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <SpringyInput
            label={t('title')}
            value={draft.title}
            maxLength={TITLE_MAX}
            disabled={!editable}
            error={fieldErrors['title']}
            onChange={(event) => set('title', event.target.value)}
          />

          <MarkdownField
            label={t('summary')}
            hint={t('summaryHint')}
            value={draft.summary}
            maxLength={SUMMARY_MAX}
            disabled={!editable}
            error={fieldErrors['summary']}
            rows={8}
            onChange={(value) => set('summary', value)}
          />

          <section aria-labelledby="review-technologies" className="flex flex-col gap-2">
            <h2 id="review-technologies" className="text-sm font-black text-brand">
              {t('technologies')}
            </h2>
            {draft.technologies.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {draft.technologies.map((tech) => (
                  <li
                    key={tech.id}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border bg-surface py-1 pr-1 pl-3 text-xs font-bold',
                      conflicted.has(tech.id) && 'border-st-rejected/50 text-st-rejected',
                    )}
                  >
                    {tech.name}
                    {editable ? (
                      <button
                        type="button"
                        aria-label={t('removeTechnology', { name: tech.name })}
                        onClick={() =>
                          set(
                            'technologies',
                            draft.technologies.filter((x) => x.id !== tech.id),
                          )
                        }
                        className="grid size-6 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
                      >
                        <X aria-hidden className="size-3.5" />
                      </button>
                    ) : (
                      <span className="w-2" />
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
            {editable && draft.technologies.length < TECHNOLOGIES_MAX ? (
              <div className="max-w-md">
                <TechnologyCombobox
                  key={draft.technologies.length}
                  value={null}
                  categories={categories}
                  disabled={false}
                  label={t('addTechnology')}
                  onChange={(pick) =>
                    draft.technologies.some((x) => x.id === pick.id)
                      ? undefined
                      : set('technologies', [...draft.technologies, { id: pick.id, name: pick.name }])
                  }
                />
              </div>
            ) : null}
          </section>

          <ReviewGroundsPicker
            systemId={systemId}
            value={draft.grounds}
            disabled={!editable}
            onChange={(grounds) => set('grounds', grounds)}
          />

          <section aria-labelledby="review-links" className="flex flex-col gap-2">
            <h2 id="review-links" className="text-sm font-black text-brand">
              {t('links')}
            </h2>
            <p className="-mt-1 text-xs text-muted">{t('linksHint')}</p>
            <LinkListEditor
              value={draft.links}
              max={20}
              disabled={!editable}
              addLabel={t('addLink')}
              onChange={(links) => set('links', links)}
            />
          </section>

          <ChecklistAnswers
            items={version.checklist.items}
            answers={draft.answers}
            disabled={!editable}
            flagged={flagged}
            onChange={(answers) => set('answers', answers)}
          />

          {otherErrors.length > 0 ? (
            <ul className="flex flex-col gap-1 rounded-2xl border border-danger/40 p-4 text-sm text-danger">
              {otherErrors.map(([field, message]) => (
                <li key={field}>{message}</li>
              ))}
            </ul>
          ) : null}
        </div>

        {editable ? (
          <aside className="flex flex-col gap-3 xl:sticky xl:top-36 xl:self-start">
            <QueryError query={readiness} compact className="rounded-xl bg-surface" />
            <ReadinessPanel
              readiness={readiness.data}
              pending={readiness.isFetching}
              technologyName={(id) => version.technologies.find((x) => x.id === id)?.name ?? id}
            />
          </aside>
        ) : null}
      </div>

      <ConflictDialog
        open={conflict !== null}
        fields={
          conflict
            ? [
                { key: 'title', label: t('title'), before: conflict.title, after: draft.title },
                { key: 'summary', label: t('summary'), before: conflict.body.summary, after: draft.summary },
              ]
            : []
        }
        onUseLatest={() => {
          if (!conflict) return
          etag.current = conflict.etag
          const latest = draftOf(conflict)
          setVersion(conflict)
          setDraft(latest)
          markSaved(latest)
          setConflict(null)
        }}
        onKeepMine={() => {
          if (!conflict) return
          const mine = draft
          setConflict(null)
          void patch(mine, conflict.etag).then(() => markSaved(mine))
        }}
      />
    </div>
  )
}
