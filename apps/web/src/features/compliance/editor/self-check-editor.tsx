'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { routes } from '@/shared/lib/routes'
import { ConflictDialog } from '@/shared/review/conflict-dialog'
import type { CategoryOption } from '@/shared/ui/technology-combobox'
import { CitationChips } from '../citation-chips'
import { AnswerProgress } from './answer-progress'
import { CITATIONS_MAX, type Item, LINKS_MAX } from './answer-rules'
import { SELF_TONE } from './answer-tones'
import { BaselineItemsPanel } from './baseline-items-panel'
import { ChoiceGroup } from './choice-group'
import { EditorBar, LockedNotice, SaveIndicator } from './editor-chrome'
import { EvidenceDrawer } from './evidence-drawer'
import { ItemAnswers } from './item-answers'
import { ItemRow } from './item-row'
import { LinkListEditor } from './link-list-editor'
import { NoteField } from './note-field'
import { selfDraftOf, selfInputOf, selfProblem } from './self-check-model'
import { SubmitDialog } from './submit-dialog'
import { TechnologiesEditor } from './technologies-editor'
import { conflictFields, useAssessmentEditor, type Version } from './use-assessment-editor'

export function SelfCheckEditor({
  initial,
  categories,
  canSubmit,
}: {
  initial: Version
  categories: CategoryOption[]
  /** 담당이 없을 때는 아키텍트 */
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
            onDone={() => router.push(routes.compliance.detail(version.code))}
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
