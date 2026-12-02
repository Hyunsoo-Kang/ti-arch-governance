'use client'

import type { Schemas } from '@tig/api-client'
import { ArrowRightLeft, History, Sparkles } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { ConflictDialog } from '@/shared/review/conflict-dialog'
import type { CategoryOption } from '@/shared/ui/technology-combobox'
import { BaselineItemsPanel } from './baseline-items-panel'
import { CitationChips } from './citation-chips'
import { EvidenceDrawer } from './evidence-drawer'
import { type ExceptionDraft, ExceptionInput, exceptionProblem } from './exception-input'
import {
  AnswerProgress,
  CITATIONS_MAX,
  ChoiceGroup,
  type CitationView,
  citationRefOf,
  differs,
  type Item,
  ItemAnswers,
  ItemRow,
  JUDGMENT_NOTE_MIN,
  JUDGMENT_TONE,
  type JudgmentValue,
  kstToday,
  NoteField,
  parseVersionCitation,
  SELF_TONE,
  SelfAnswerView,
} from './item-answers'
import { PrejudgeBar, SuggestionChip, usePrejudgment } from './prejudge'
import { orderBySuggestion, type PrejudgeOrder } from './prejudge-order'
import { ReturnDialog } from './return-dialog'
import {
  conflictFields,
  EditorBar,
  LockedNotice,
  SaveIndicator,
  useAssessmentEditor,
  type Version,
} from './self-check-editor'
import { TechnologiesEditor } from './technologies-editor'

interface JudgmentDraft {
  value: JudgmentValue | null
  note: string
  citations: CitationView[]
  exception: ExceptionDraft | null
}

const VALUES = ['compliant', 'noncompliant', 'exception', 'na'] as const

function judgmentDraftOf(item: Item): JudgmentDraft {
  const e = item.exception
  return {
    value: item.judgment.value,
    note: item.judgment.note,
    citations: item.judgment.citations,
    exception: !e
      ? null
      : e.kind === 'adr'
        ? { kind: 'adr', adr: e.adr ?? '' }
        : { kind: 'own', reason: e.reason ?? '', expiresOn: e.expiresOn ?? '' },
  }
}

function judgmentInputOf(item: Item, d: JudgmentDraft): Schemas['JudgmentItemInputDto'] | null {
  let exception: Schemas['ExceptionInputDto'] | null = null
  if (d.value === 'exception' && d.exception) {
    if (d.exception.kind === 'adr') {
      const adr = parseVersionCitation(d.exception.adr)
      if (!adr) return null
      exception = { kind: 'adr', adr }
    } else exception = { kind: 'own', reason: d.exception.reason.trim(), expiresOn: d.exception.expiresOn }
  }
  return {
    key: item.key,
    judgment: { value: d.value, note: d.note, citations: d.citations.map(citationRefOf) },
    exception,
  }
}

type JudgmentProblem = 'needNote' | 'needException' | null
function judgmentProblem(_item: Item, d: JudgmentDraft): JudgmentProblem {
  if (d.value && d.value !== 'compliant' && d.note.trim().length < JUDGMENT_NOTE_MIN) return 'needNote'
  if (d.value === 'exception' && exceptionProblem(d.exception, kstToday())) return 'needException'
  return null
}

/**
 * 판정 편집기(T037, FR-013~FR-015·FR-021·FR-023): 항목마다 자가 점검 값을 읽기 전용으로 옆에 두고
 * 판정 4종과 의견을 고른다. 자가 점검과 판정이 어긋나면 "자가 점검: 충족 / 판정: 미준수" 차이 표시.
 */
export function JudgmentEditor({
  initial,
  categories,
  canJudge,
  aiEnabled = false,
}: {
  initial: Version
  categories: CategoryOption[]
  canJudge: boolean
  /** AI 기능이 켜져 있으면 사전 판정 제안(011 US4)을 보이고 부를 수 있다 */
  aiEnabled?: boolean
}) {
  const t = useTranslations('compliance.editor')
  const router = useRouter()
  const editor = useAssessmentEditor({
    initial,
    kind: 'judgment',
    enabled: initial.editable.judgment,
    draftOfItem: judgmentDraftOf,
    toInput: judgmentInputOf,
    problemOf: judgmentProblem,
  })
  const { version, drafts, setItem } = editor
  const editable = version.editable.judgment
  const selfPending = version.selfCheck.required && version.selfCheck.submittedAt === null
  const canReturn = canJudge && version.selfCheck.required && version.selfCheck.submittedAt !== null

  const judged = version.items.filter((i) => drafts[i.key]?.value != null).length
  const diffCount = version.items.filter((i) => differs(i.self.answer, drafts[i.key]?.value ?? null)).length
  const prejudgment = usePrejudgment(version.code, version.versionNo, aiEnabled && canJudge)
  const [order, setOrder] = useState<PrejudgeOrder>('items')
  const suggestions = prejudgment.suggestions
  const templateItems = orderBySuggestion(
    version.items.filter((i) => i.kind === 'template'),
    suggestions,
    order,
  )
  const baselineItems = orderBySuggestion(
    version.items.filter((i) => i.kind === 'baseline'),
    suggestions,
    order,
  )
  const options = VALUES.map((value) => ({
    value,
    label: t(`judgment.${value}`),
    icon: JUDGMENT_TONE[value].icon,
    on: JUDGMENT_TONE[value].on,
  }))
  const toneOf = (item: Item) => {
    const v = drafts[item.key]?.value
    return v ? JUDGMENT_TONE[v].soft : undefined
  }

  const renderAside = (item: Item) => (
    <ChoiceGroup
      label={t('items.judgmentGroup', { key: item.key })}
      options={options}
      value={drafts[item.key]?.value ?? null}
      disabled={!editable}
      onChange={(value) => {
        const d = drafts[item.key]
        setItem(item.key, {
          value,
          ...(value === 'exception' && !d?.exception && item.adrCandidate
            ? { exception: { kind: 'adr', adr: item.adrCandidate } as const }
            : {}),
        })
      }}
    />
  )

  const renderAnswer = (item: Item) => {
    const d = drafts[item.key]
    if (!d) return null
    const problem = judgmentProblem(item, d)
    const diff = differs(item.self.answer, d.value)
    const noteNeeded = d.value !== null && d.value !== 'compliant'
    const suggestion = suggestions.get(item.key)
    return (
      <div className="grid gap-4 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
        <div
          aria-label={t('judge.selfSide')}
          role="group"
          className="flex flex-col gap-2 rounded-xl bg-surface/60 px-3 py-2"
        >
          <p className="text-[11px] font-black tracking-wide text-muted">{t('judge.selfSide')}</p>
          <SelfAnswerView self={item.self} />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          {suggestion ? (
            <SuggestionChip
              suggestion={suggestion}
              current={d.value}
              disabled={!editable}
              onApply={(value) =>
                setItem(item.key, {
                  value,
                  ...(value === 'exception' && !d.exception && item.adrCandidate
                    ? { exception: { kind: 'adr', adr: item.adrCandidate } as const }
                    : {}),
                })
              }
            />
          ) : null}
          {diff && item.self.answer && d.value ? (
            <DiffBadge self={item.self.answer} judgment={d.value} />
          ) : null}
          {item.prefill ? (
            <p
              className={cn(
                'inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                item.prefill.expired ? 'bg-danger/10 text-danger' : 'bg-primary/8 text-brand',
              )}
            >
              <History aria-hidden className="size-3" />
              {item.prefill.expired
                ? t('judge.prefillExpired', { from: item.prefill.from })
                : t('judge.prefill', { from: item.prefill.from })}
            </p>
          ) : null}
          {editable && item.adrCandidate && d.value !== 'exception' ? (
            <button
              type="button"
              onClick={() =>
                setItem(item.key, {
                  value: 'exception',
                  exception: { kind: 'adr', adr: item.adrCandidate ?? '' },
                })
              }
              className="inline-flex w-fit items-center gap-1.5 rounded-full border border-dashed border-st-needs/60 px-3 py-1 text-xs font-bold text-st-needs hover:bg-st-needs/10"
            >
              <Sparkles aria-hidden className="size-3.5" />
              {t('judge.useCandidate', { adr: item.adrCandidate })}
            </button>
          ) : null}
          {d.value !== null || d.note.length > 0 ? (
            <NoteField
              label={t('items.judgmentNoteLabel', { key: item.key })}
              value={d.note}
              disabled={!editable}
              placeholder={t(noteNeeded ? 'items.judgmentNoteRequired' : 'items.judgmentNotePlaceholder', {
                min: JUDGMENT_NOTE_MIN,
              })}
              error={
                problem === 'needNote'
                  ? t('items.needJudgmentNote', { min: JUDGMENT_NOTE_MIN, count: d.note.trim().length })
                  : problem === null
                    ? (editor.serverErrors[item.key] ?? null)
                    : null
              }
              onChange={(note) => setItem(item.key, { note })}
            />
          ) : null}
          {d.value === 'exception' ? (
            <ExceptionInput
              code={version.code}
              versionNo={version.versionNo}
              item={item}
              value={d.exception}
              disabled={!editable}
              showErrors={d.exception !== null}
              onChange={(exception) => setItem(item.key, { exception })}
            />
          ) : null}
          {d.value !== null || d.citations.length > 0 ? (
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
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <div className="flex w-full flex-col gap-10">
      <EditorBar citation={`${version.code}@v${version.versionNo}`}>
        {editable ? <SaveIndicator state={editor.state} pending={editor.pendingKeys.length} /> : null}
        <AnswerProgress done={judged} total={version.items.length} label={t('items.progressJudged')} />
        {diffCount > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-st-needs/12 px-2.5 py-0.5 text-xs font-bold text-st-needs">
            <ArrowRightLeft aria-hidden className="size-3" />
            {t('judge.diffCount', { count: diffCount })}
          </span>
        ) : null}
        {canReturn ? (
          <span className="ml-auto">
            <ReturnDialog
              code={version.code}
              versionNo={version.versionNo}
              onDone={() => router.push(`/compliance/${version.code}`)}
            />
          </span>
        ) : null}
      </EditorBar>

      {!editable ? (
        <LockedNotice
          title={selfPending ? t('judge.pendingTitle') : t('judge.readOnlyTitle')}
          body={selfPending ? t('judge.pendingBody') : t('judge.readOnlyBody')}
        />
      ) : !version.selfCheck.required ? (
        <p className="text-xs text-muted">{t('judge.noSelfChecker')}</p>
      ) : null}

      {aiEnabled && canJudge ? (
        <PrejudgeBar prejudgment={prejudgment} canRun={editable} order={order} onOrder={setOrder} />
      ) : null}

      <ItemAnswers id="cmp-judge-items" title={t('judge.itemsTitle')} lead={t('judge.itemsLead')}>
        {templateItems.map((item) => (
          <ItemRow key={item.key} item={item} tone={toneOf(item)} aside={renderAside(item)}>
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
          flagged={new Set()}
          toneOf={toneOf}
          renderAside={renderAside}
          renderAnswer={renderAnswer}
        />
      </div>

      <ConflictDialog
        open={editor.conflict !== null}
        fields={conflictFields(editor.conflict, drafts, judgmentDraftOf, (d) =>
          [d.value ? t(`judgment.${d.value}`) : t('judgment.none'), d.note.trim()]
            .filter(Boolean)
            .join(' — '),
        )}
        onUseLatest={editor.resolveConflict.useLatest}
        onKeepMine={editor.resolveConflict.keepMine}
      />
    </div>
  )
}

/** 차이 표시: "자가 점검: 충족 / 판정: 미준수" — 두 값을 화살표로 잇는다 */
function DiffBadge({ self, judgment }: { self: 'met' | 'unmet' | 'na'; judgment: JudgmentValue }) {
  const t = useTranslations('compliance.editor')
  return (
    <p className="m-wipe-right inline-flex w-fit flex-wrap items-center gap-1.5 rounded-full border border-st-needs/50 bg-st-needs/8 py-0.5 pr-2.5 pl-1 text-[11px] font-bold">
      <span className="rounded-full bg-st-needs px-1.5 py-0.5 text-white">{t('judge.diff')}</span>
      <span className={cn('rounded-full px-1.5', SELF_TONE[self].soft)}>
        {t('judge.diffSelf', { value: t(`answer.${self}`) })}
      </span>
      <span aria-hidden className="text-muted">
        /
      </span>
      <span className={cn('rounded-full px-1.5', JUDGMENT_TONE[judgment].soft)}>
        {t('judge.diffJudgment', { value: t(`judgment.${judgment}`) })}
      </span>
    </p>
  )
}
