'use client'

import type { Schemas } from '@tig/api-client'
import { AlertTriangle, Check, CloudUpload, Loader2, Lock, Send, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { ConflictDialog } from '@/shared/review/conflict-dialog'
import { type SaveState, useAutosave } from '@/shared/review/use-autosave'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import type { CategoryOption } from '@/shared/ui/technology-combobox'
import { BaselineItemsPanel } from './baseline-items-panel'
import { CitationChips } from './citation-chips'
import { EvidenceDrawer } from './evidence-drawer'
import {
  AnswerProgress,
  CITATIONS_MAX,
  ChoiceGroup,
  type CitationView,
  citationRefOf,
  cleanLinks,
  type Item,
  ItemAnswers,
  ItemRow,
  type LinkItem,
  LinkListEditor,
  LINKS_MAX,
  NoteField,
  SELF_TONE,
  type SelfAnswer,
} from './item-answers'
import { TechnologiesEditor } from './technologies-editor'

export type Version = Schemas['AssessmentVersionDto']
type TechnologyChange = Schemas['TechnologyChangeDto']
type Kind = 'self-check' | 'judgment'
type I = Schemas['SelfItemInputDto'] | Schemas['JudgmentItemInputDto']

/* ───────────────────────── 공용 편집 훅(자가 점검·판정) ───────────────────────── */

/**
 * 평가 편집 공용(FR-015): 항목별 초안, 1.5초 자동 저장(If-Match), 충돌 대화상자, 사용 기술 변경.
 * 규칙에 어긋난 항목은 보내지 않고 그 자리에서 알린다(서버는 한 항목이라도 어긋나면 저장 전체를 거절한다).
 * 바뀐 항목 키만 보내므로 다른 항목은 덮어쓰지 않는다.
 */
export function useAssessmentEditor<D>({
  initial,
  kind,
  enabled,
  draftOfItem,
  toInput,
  problemOf,
}: {
  initial: Version
  kind: Kind
  enabled: boolean
  draftOfItem: (item: Item) => D
  toInput: (item: Item, draft: D) => I | null
  /** 규칙 문제(메시지) — 있으면 저장하지 않는다 */
  problemOf: (item: Item, draft: D) => string | null
}) {
  const [version, setVersion] = useState(initial)
  const [drafts, setDrafts] = useState<Record<string, D>>(() => draftsOf(initial, draftOfItem))
  const [conflict, setConflict] = useState<Version | null>(null)
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({})
  const [lockedBy, setLockedBy] = useState<ApiError | null>(null)
  const etag = useRef(initial.etag)
  const current = useRef(initial)
  const { code, versionNo } = initial
  const path = useMemo(() => ({ code, versionNo }), [code, versionNo])

  const adopt = useCallback((next: Version) => {
    etag.current = next.etag
    current.current = next
    setVersion(next)
  }, [])

  /** 보낼 수 있는(규칙에 맞는) 항목 입력 */
  const sendable = useMemo(() => {
    const out: Record<string, I> = {}
    for (const item of version.items) {
      const d = drafts[item.key]
      if (d === undefined || problemOf(item, d)) continue
      const input = toInput(item, d)
      if (input) out[item.key] = input
    }
    return out
  }, [drafts, problemOf, toInput, version.items])

  const changedAgainst = useCallback(
    (value: Record<string, I>, base: Version): I[] =>
      base.items.flatMap((item) => {
        const mine = value[item.key]
        if (!mine) return []
        const theirs = toInput(item, draftOfItem(item))
        return JSON.stringify(mine) === JSON.stringify(theirs) ? [] : [mine]
      }),
    [draftOfItem, toInput],
  )

  const send = useCallback(
    async (body: { items?: I[]; technologies?: TechnologyChange }, ifMatch: string) => {
      const next =
        kind === 'self-check'
          ? await unwrap(
              api.PATCH('/api/v1/compliance/assessments/{code}/versions/{versionNo}/self-check', {
                params: { path, header: { 'If-Match': ifMatch } },
                body: body as Schemas['SaveSelfCheckDto'],
              }),
            )
          : await unwrap(
              api.PATCH('/api/v1/compliance/assessments/{code}/versions/{versionNo}/judgment', {
                params: { path, header: { 'If-Match': ifMatch } },
                body,
              }),
            )
      adopt(next)
      setServerErrors({})
      return next
    },
    [adopt, kind, path],
  )

  const reload = useCallback(
    () => unwrap(api.GET('/api/v1/compliance/assessments/{code}/versions/{versionNo}', { params: { path } })),
    [path],
  )

  /** 저장 실패 공통 처리: 충돌 → 최신과 비교, 잠김 → 최신을 읽기 전용으로, 검증 → 항목 옆 메시지 */
  const onFailure = useCallback(
    async (error: unknown) => {
      if (!(error instanceof ApiError)) return
      if (error.code === 'conflict') setConflict(await reload())
      else if (
        error.code === 'self-check-locked' ||
        error.code === 'self-check-pending' ||
        error.code === 'forbidden'
      ) {
        setLockedBy(error)
        adopt(await reload())
      } else if (error.code === 'validation') {
        const items = (error.problem?.['items'] ?? []) as { key: string; message: string }[]
        const byKey: Record<string, string> = {}
        for (const i of items) byKey[i.key] ??= i.message
        for (const e of error.problem?.errors ?? []) {
          const key = /^items\.([KB]-\d+)\./.exec(e.field)?.[1]
          if (key) byKey[key] ??= e.message
        }
        setServerErrors(byKey)
      }
    },
    [adopt, reload],
  )

  const save = useCallback(
    async (value: Record<string, I>) => {
      const items = changedAgainst(value, current.current)
      if (items.length === 0) return
      try {
        await send({ items }, etag.current)
      } catch (error) {
        await onFailure(error)
        throw error
      }
    },
    [changedAgainst, onFailure, send],
  )

  const beacon = useCallback(
    (value: Record<string, I>) => {
      const items = changedAgainst(value, current.current)
      if (items.length === 0) return
      void fetch(`/api/v1/compliance/assessments/${code}/versions/${versionNo}/${kind}`, {
        method: 'PATCH',
        keepalive: true,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'If-Match': etag.current },
        body: JSON.stringify({ items }),
      })
    },
    [changedAgainst, code, kind, versionNo],
  )

  const { state, flush, markSaved } = useAutosave({ value: sendable, save, onBeforeUnload: beacon, enabled })

  /** 사용 기술을 바꾸면 곧바로 저장한다. 서버가 B-n을 다시 계산해 돌려준다 */
  const changeTechnologies = useCallback(
    async (technologies: TechnologyChange) => {
      await flush()
      try {
        const next = await send({ technologies }, etag.current)
        setDrafts((d) => {
          const out: Record<string, D> = {}
          for (const item of next.items) out[item.key] = d[item.key] ?? draftOfItem(item)
          return out
        })
      } catch (error) {
        await onFailure(error)
        throw error
      }
    },
    [draftOfItem, flush, onFailure, send],
  )

  const setItem = useCallback(
    (key: string, patch: Partial<D>) =>
      setDrafts((d) => {
        const before = d[key]
        return before === undefined ? d : { ...d, [key]: { ...before, ...patch } }
      }),
    [],
  )

  const pendingKeys = version.items
    .filter((item) => {
      const d = drafts[item.key]
      return (
        d !== undefined &&
        problemOf(item, d) !== null &&
        JSON.stringify(d) !== JSON.stringify(draftOfItem(item))
      )
    })
    .map((i) => i.key)

  const resolveConflict = {
    useLatest: () => {
      if (!conflict) return
      adopt(conflict)
      const latest = draftsOf(conflict, draftOfItem)
      setDrafts(latest)
      const value: Record<string, I> = {}
      for (const item of conflict.items) {
        const input = toInput(item, draftOfItem(item))
        if (input) value[item.key] = input
      }
      markSaved(value)
      setConflict(null)
    },
    keepMine: () => {
      if (!conflict) return
      const mine = sendable
      const items = changedAgainst(mine, conflict)
      setConflict(null)
      void send({ items }, conflict.etag)
        .then(() => markSaved(mine))
        .catch(onFailure)
    },
  }

  return {
    version,
    adopt,
    reload,
    drafts,
    setItem,
    state,
    flush,
    pendingKeys,
    serverErrors,
    lockedBy,
    conflict,
    resolveConflict,
    changeTechnologies,
  }
}

function draftsOf<D>(version: Version, draftOfItem: (item: Item) => D): Record<string, D> {
  return Object.fromEntries(version.items.map((item) => [item.key, draftOfItem(item)]))
}

/** 저장 상태 표시 + 규칙에 어긋나 저장을 미룬 항목 수 */
export function SaveIndicator({ state, pending }: { state: SaveState; pending: number }) {
  const t = useTranslations('compliance.editor.save')
  const Icon = {
    idle: Check,
    saved: Check,
    dirty: CloudUpload,
    saving: Loader2,
    error: AlertTriangle,
    conflict: AlertTriangle,
  }[state]
  return (
    <span className="inline-flex items-center gap-3">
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
      {pending > 0 ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-st-needs/12 px-2 py-0.5 text-xs font-bold text-st-needs">
          <AlertTriangle aria-hidden className="size-3" />
          {t('pending', { count: pending })}
        </span>
      ) : null}
    </span>
  )
}

/** 충돌 대화상자 칸: 최신과 내 초안이 다른 항목만 */
export function conflictFields<D>(
  latest: Version | null,
  drafts: Record<string, D>,
  draftOfItem: (item: Item) => D,
  describe: (draft: D) => string,
) {
  if (!latest) return []
  return latest.items.flatMap((item) => {
    const mine = drafts[item.key]
    if (mine === undefined) return []
    const before = describe(draftOfItem(item))
    const after = describe(mine)
    return before === after ? [] : [{ key: item.key, label: `${item.key} ${item.question}`, before, after }]
  })
}

/** 편집기 위쪽 고정 줄(인용·저장 상태·진행·동작) */
export function EditorBar({ citation, children }: { citation: string; children: ReactNode }) {
  return (
    <div className="sticky top-16 z-20 flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-background/90 py-3 backdrop-blur">
      <span className="font-mono text-sm font-bold text-brand">{citation}</span>
      {children}
    </div>
  )
}

/* ───────────────────────── 자가 점검 ───────────────────────── */

interface SelfDraft {
  answer: SelfAnswer | null
  note: string
  links: LinkItem[]
  citations: CitationView[]
}

const selfDraftOf = (item: Item): SelfDraft => ({
  answer: item.self.answer,
  note: item.self.note,
  links: item.self.links,
  citations: item.self.citations,
})

const selfInputOf = (item: Item, d: SelfDraft): Schemas['SelfItemInputDto'] => ({
  key: item.key,
  self: {
    answer: d.answer,
    note: d.note,
    links: cleanLinks(d.links),
    citations: d.citations.map(citationRefOf),
  },
})

type SelfProblem = 'needNote' | 'needEvidence' | null
function selfProblem(item: Item, d: SelfDraft): SelfProblem {
  if ((d.answer === 'unmet' || d.answer === 'na') && d.note.trim().length === 0) return 'needNote'
  if (d.answer === 'met' && item.evidenceRequired && cleanLinks(d.links).length + d.citations.length === 0)
    return 'needEvidence'
  return null
}

/**
 * 자가 점검 편집기(T036, FR-010·FR-011·FR-015): 자동 저장·충돌 대화상자는 리뷰 편집기와 같다.
 * 필수 항목을 모두 응답하면 확인을 거쳐 제출하고, 제출하면 응답이 잠긴다.
 */
export function SelfCheckEditor({
  initial,
  categories,
  canSubmit,
}: {
  initial: Version
  categories: CategoryOption[]
  /** 자가 점검 담당(또는 담당이 없을 때 아키텍트) */
  canSubmit: boolean
}) {
  const t = useTranslations('compliance.editor')
  const router = useRouter()
  const [flagged, setFlagged] = useState<Set<string>>(new Set())
  const editor = useAssessmentEditor({
    initial,
    kind: 'self-check',
    enabled: initial.editable.selfCheck,
    draftOfItem: selfDraftOf,
    toInput: selfInputOf,
    problemOf: selfProblem,
  })
  const { version, drafts, setItem } = editor
  const editable = version.editable.selfCheck
  const submitted = version.selfCheck.submittedAt !== null

  const required = version.items.filter((i) => i.required)
  const answered = required.filter((i) => drafts[i.key]?.answer != null).length
  const templateItems = version.items.filter((i) => i.kind === 'template')
  const baselineItems = version.items.filter((i) => i.kind === 'baseline')
  const options = (['met', 'unmet', 'na'] as const).map((value) => ({
    value,
    label: t(`answer.${value}`),
    icon: SELF_TONE[value].icon,
    on: SELF_TONE[value].on,
  }))
  const toneOf = (item: Item) => {
    const a = drafts[item.key]?.answer
    return a ? SELF_TONE[a].soft : undefined
  }

  const renderAside = (item: Item) => (
    <ChoiceGroup
      label={t('items.answerGroup', { key: item.key })}
      options={options}
      value={drafts[item.key]?.answer ?? null}
      disabled={!editable}
      onChange={(answer) => {
        setItem(item.key, { answer })
        setFlagged((f) => (f.has(item.key) ? new Set([...f].filter((k) => k !== item.key)) : f))
      }}
    />
  )

  const renderAnswer = (item: Item) => {
    const d = drafts[item.key]
    if (!d) return null
    const problem = selfProblem(item, d)
    const showNote = d.answer !== null || d.note.length > 0
    return (
      <>
        {showNote ? (
          <NoteField
            label={t('items.noteLabel', { key: item.key })}
            value={d.note}
            disabled={!editable}
            placeholder={t(d.answer === 'met' ? 'items.notePlaceholder' : 'items.noteRequiredPlaceholder')}
            error={problem === 'needNote' ? t('items.needNote') : (editor.serverErrors[item.key] ?? null)}
            onChange={(note) => setItem(item.key, { note })}
          />
        ) : null}
        {d.answer !== null || d.links.length > 0 || d.citations.length > 0 ? (
          <div className="flex flex-col gap-2">
            {item.evidenceRequired || d.links.length > 0 ? (
              <LinkListEditor
                compact
                value={d.links}
                max={LINKS_MAX}
                disabled={!editable}
                addLabel={t('items.addLink')}
                onChange={(links) => setItem(item.key, { links })}
              />
            ) : editable ? (
              <button
                type="button"
                onClick={() => setItem(item.key, { links: [{ name: '', url: '' }] })}
                className="w-fit text-xs font-bold text-muted underline-offset-2 hover:text-brand hover:underline"
              >
                + {t('items.addLink')}
              </button>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              <CitationChips
                citations={d.citations}
                onRemove={
                  editable
                    ? (label) =>
                        setItem(item.key, { citations: d.citations.filter((c) => c.label !== label) })
                    : undefined
                }
              />
              {editable && d.citations.length < CITATIONS_MAX ? (
                <EvidenceDrawer
                  code={version.code}
                  versionNo={version.versionNo}
                  itemKey={item.key}
                  cited={d.citations}
                  disabled={!editable}
                  onCite={(added) =>
                    setItem(item.key, { citations: [...d.citations, ...added].slice(0, CITATIONS_MAX) })
                  }
                />
              ) : null}
            </div>
            {problem === 'needEvidence' ? (
              <p className="text-xs font-bold text-st-needs">{t('items.needEvidence')}</p>
            ) : null}
          </div>
        ) : null}
      </>
    )
  }

  return (
    <div className="flex w-full flex-col gap-10">
      <EditorBar citation={`${version.code}@v${version.versionNo}`}>
        {editable ? <SaveIndicator state={editor.state} pending={editor.pendingKeys.length} /> : null}
        <AnswerProgress done={answered} total={required.length} label={t('items.progress')} />
        {editable && canSubmit ? (
          <SubmitDialog
            code={version.code}
            versionNo={version.versionNo}
            unanswered={required.length - answered}
            pending={editor.pendingKeys}
            beforeOpen={editor.flush}
            onProblems={(keys) => {
              setFlagged(new Set(keys))
              const first = keys[0]
              if (first)
                document
                  .getElementById(`item-${first}`)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }}
            onDone={() => router.push(`/compliance/${version.code}`)}
          />
        ) : null}
      </EditorBar>

      {!editable ? (
        <LockedNotice
          title={submitted ? t('self.lockedTitle') : t('self.readOnlyTitle')}
          body={
            submitted
              ? t('self.lockedBody', {
                  name: version.selfCheck.submittedBy?.name ?? '-',
                  at: version.selfCheck.submittedAt ? formatKstDateTime(version.selfCheck.submittedAt) : '-',
                })
              : t('self.readOnlyBody')
          }
        />
      ) : null}

      <ItemAnswers id="cmp-self-items" title={t('self.itemsTitle')} lead={t('self.itemsLead')}>
        {templateItems.map((item) => (
          <ItemRow
            key={item.key}
            item={item}
            tone={toneOf(item)}
            flagged={flagged.has(item.key)}
            aside={renderAside(item)}
          >
            {renderAnswer(item)}
          </ItemRow>
        ))}
      </ItemAnswers>

      <div className="flex flex-col gap-8 rounded-3xl border border-dashed p-5 sm:p-6">
        <TechnologiesEditor
          technologies={version.technologies}
          removed={version.removedTechnologies}
          categories={categories}
          disabled={!editable}
          onAdd={(id) => editor.changeTechnologies({ add: [id] })}
          onRemove={(id, reason) => editor.changeTechnologies({ remove: [{ technologyId: id, reason }] })}
        />
        <BaselineItemsPanel
          items={baselineItems}
          technologyCount={version.technologies.length}
          flagged={flagged}
          toneOf={toneOf}
          renderAside={renderAside}
          renderAnswer={renderAnswer}
        />
      </div>

      <ConflictDialog
        open={editor.conflict !== null}
        fields={conflictFields(editor.conflict, drafts, selfDraftOf, (d) =>
          [d.answer ? t(`answer.${d.answer}`) : t('answer.none'), d.note.trim()].filter(Boolean).join(' — '),
        )}
        onUseLatest={editor.resolveConflict.useLatest}
        onKeepMine={editor.resolveConflict.keepMine}
      />
    </div>
  )
}

export function LockedNotice({
  title,
  body,
  children,
}: {
  title: string
  body: string
  children?: ReactNode
}) {
  return (
    <div role="note" className="m-wipe-down flex items-start gap-3 rounded-2xl border bg-surface p-5">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-brand">
        <Lock aria-hidden className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-sm font-black text-brand">{title}</p>
        <p className="text-sm leading-relaxed text-muted">{body}</p>
        {children}
      </div>
    </div>
  )
}

/* ───────────────────────── 제출 ───────────────────────── */

interface NotReadyProblem {
  code: string
  message: string
  itemKeys?: string[]
}

function SubmitDialog({
  code,
  versionNo,
  unanswered,
  pending,
  beforeOpen,
  onProblems,
  onDone,
}: {
  code: string
  versionNo: number
  unanswered: number
  pending: string[]
  beforeOpen: () => Promise<void>
  onProblems: (keys: string[]) => void
  onDone: () => void
}) {
  const t = useTranslations('compliance.editor.self')
  const problemMessage = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [problems, setProblems] = useState<NotReadyProblem[]>([])

  async function submit() {
    setState('loading')
    setError(null)
    setProblems([])
    try {
      await unwrap(
        api.POST('/api/v1/compliance/assessments/{code}/versions/{versionNo}/self-check/submission', {
          params: { path: { code, versionNo } },
        }),
      )
      setState('success')
      window.setTimeout(() => {
        setOpen(false)
        setState('idle')
        onDone()
      }, 700)
    } catch (cause) {
      setState('idle')
      const list =
        cause instanceof ApiError && cause.code === 'not-ready'
          ? ((cause.problem?.['problems'] ?? []) as NotReadyProblem[])
          : []
      setProblems(list)
      setError(problemMessage(cause))
      onProblems([...new Set(list.flatMap((p) => p.itemKeys ?? []))])
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setOpen(false)
          setError(null)
          setProblems([])
          return
        }
        void beforeOpen().then(() => setOpen(true))
      }}
    >
      <Dialog.Trigger asChild>
        <Button type="button" size="sm" className="ml-auto rounded-full">
          <Send aria-hidden className="size-4" />
          {t('submit')}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">{t('submitTitle')}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {t('submitLead')}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('close')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          {unanswered > 0 ? <Alert tone="error">{t('unanswered', { count: unanswered })}</Alert> : null}
          {pending.length > 0 ? (
            <Alert tone="error">{t('pendingInvalid', { keys: pending.join(', ') })}</Alert>
          ) : null}
          {error ? <Alert tone="error">{error}</Alert> : null}
          {problems.length > 0 ? (
            <ul className="flex flex-col gap-2 text-sm">
              {problems.map((p) => (
                <li key={p.code} className="flex flex-col gap-1 rounded-lg border border-st-needs/40 p-3">
                  <span className="font-bold text-st-needs">{p.message}</span>
                  {p.itemKeys && p.itemKeys.length > 0 ? (
                    <span className="flex flex-wrap gap-1.5">
                      {p.itemKeys.map((key) => (
                        <a
                          key={key}
                          href={`#item-${key}`}
                          onClick={() => setOpen(false)}
                          className="rounded-full border px-2 py-0.5 font-mono text-xs font-bold hover:border-primary hover:text-primary"
                        >
                          {key}
                        </a>
                      ))}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          <LoadingButton
            type="button"
            state={state}
            successLabel={t('submitted')}
            disabled={pending.length > 0}
            onClick={() => void submit()}
          >
            <Send aria-hidden className="size-4" />
            {t('submitConfirm')}
          </LoadingButton>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
