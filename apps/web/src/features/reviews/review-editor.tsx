'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { AlertTriangle, Check, CloudUpload, Loader2, Send, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { type ReactNode, useCallback, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { ConflictDialog } from '@/shared/review/conflict-dialog'
import { MarkdownField } from '@/shared/review/markdown-field'
import { type SaveState, useAutosave } from '@/shared/review/use-autosave'
import { Button } from '@/shared/ui/button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { type CategoryOption, TechnologyCombobox } from '@/shared/ui/technology-combobox'
import { ChecklistAnswers, type DraftAnswer } from './checklist-answers'
import { cleanLinks, type LinkItem, LinkListEditor } from './link-list-editor'
import { ReadinessPanel } from './readiness-panel'
import { ReviewStatusBadge } from './review-badges'
import { type GroundPick, ReviewGroundsPicker } from './review-grounds-picker'
import { StageRequestDialog } from './stage-request-dialog'

type Version = Schemas['ReviewVersionDto']

const TITLE_MAX = 120
const SUMMARY_MAX = 20_000
const TECHNOLOGIES_MAX = 30

interface Draft {
  title: string
  summary: string
  technologies: { id: string; name: string }[]
  links: LinkItem[]
  answers: DraftAnswer[]
  grounds: GroundPick[]
}

function draftOf(version: Version): Draft {
  const byNo = new Map(version.body.answers.map((a) => [a.itemNo, a]))
  return {
    title: version.title,
    summary: version.body.summary,
    technologies: version.technologies,
    links: version.body.links,
    answers: version.checklist.items.map((item) => {
      const a = byNo.get(item.no)
      return { itemNo: item.no, answer: a?.answer ?? null, note: a?.note ?? '', evidence: a?.evidence ?? [] }
    }),
    grounds: version.grounds.map((g) => ({
      code: g.code,
      versionNo: g.versionNo,
      ...(g.itemNo ? { itemNo: g.itemNo } : {}),
      label: g.label,
      title: g.title,
      retired: g.retired,
    })),
  }
}

function bodyOf(draft: Draft) {
  return {
    title: draft.title,
    summary: draft.summary,
    technologyIds: draft.technologies.map((x) => x.id),
    links: cleanLinks(draft.links),
    answers: draft.answers.map((a) => ({
      itemNo: a.itemNo,
      answer: a.answer,
      note: a.note,
      evidence: cleanLinks(a.evidence),
    })),
    grounds: draft.grounds.map((g) => ({
      code: g.code,
      versionNo: g.versionNo,
      ...(g.itemNo ? { itemNo: g.itemNo } : {}),
    })),
  }
}

/** 리뷰 편집기(005 US1·US2): 자동 저장·충돌 대화상자는 원칙·기준선·ADR 편집기와 같다 */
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
  /** 007 AI 점검 패널 자리(app 계층이 끼운다) */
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

  const readiness = useQuery({
    queryKey: ['review-readiness', initial.code],
    enabled: editable,
    queryFn: () =>
      unwrap(api.GET('/api/v1/reviews/{code}/readiness', { params: { path: { code: initial.code } } })),
  })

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
      void queryClient.invalidateQueries({ queryKey: ['review-readiness', initial.code] })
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
        <SaveIndicator state={state} />
        <span className="ml-auto flex items-center gap-2">
          {canRequest && editable ? (
            <StageRequestDialog
              code={version.code}
              versionNo={version.versionNo}
              etag={etag.current}
              beforeOpen={flush}
              onDone={() => router.push(`/reviews/${version.code}`)}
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
          <aside className="xl:sticky xl:top-36 xl:self-start">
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

function SaveIndicator({ state }: { state: SaveState }) {
  const t = useTranslations('reviews.editor.save')
  const Icon = {
    idle: Check,
    saved: Check,
    dirty: CloudUpload,
    saving: Loader2,
    error: AlertTriangle,
    conflict: AlertTriangle,
  }[state]
  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-bold',
        state === 'error' || state === 'conflict' ? 'text-danger' : 'text-muted',
      )}
    >
      <Icon aria-hidden className={cn('size-3.5', state === 'saving' && 'animate-spin')} />
      {t(state)}
    </span>
  )
}
