'use client'

import { useMutation } from '@tanstack/react-query'
import { Check, Loader2, Sparkles, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import type { RequirementResponse } from '../body/body-model'
import {
  insertSuggestion,
  type Picked,
  pickAll,
  pickedCount,
  type ResponseSuggestion,
  type SuggestionList,
} from './response-ai-model'

type Draft = ResponseSuggestion & { notes: string[]; examples: number }

const ERROR_KEYS = ['ai-disabled', 'ai-quota-exceeded', 'ai-unavailable', 'validation', 'conflict'] as const
type ErrorKey = (typeof ERROR_KEYS)[number]

function errorKey(error: unknown): ErrorKey | 'failed' {
  const code = error instanceof ApiError ? error.code : null
  return ERROR_KEYS.find((k) => k === code) ?? 'failed'
}

const LISTS: readonly SuggestionList[] = ['strategies', 'tasks', 'risks']

/** 미리보기 목록: 목록마다 [제목, 설명] 행 */
function listsOf(draft: ResponseSuggestion, label: (key: SuggestionList) => string) {
  return LISTS.map((list) => ({
    list,
    label: label(list),
    rows:
      list === 'risks'
        ? draft.risks.map((r) => [r.risk, r.mitigation] as const)
        : draft[list].map((r) => [r.title, r.detail] as const),
  }))
}

/** 고를 수 있는 한 줄(체크 상자 + 글) */
function PickRow({
  checked,
  onToggle,
  title,
  detail,
}: {
  checked: boolean
  onToggle: () => void
  title: string
  detail: string
}) {
  return (
    <li>
      <label
        className={cn(
          'flex cursor-pointer items-start gap-3 rounded-xl border bg-background px-3 py-2.5 transition-colors hover:border-primary',
          !checked && 'opacity-55',
        )}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={onToggle}
          className="mt-1 size-4 shrink-0 accent-[var(--color-action)]"
        />
        <span className="min-w-0 text-sm leading-6">
          <span className="font-bold text-foreground">{title}</span>
          {detail ? <span className="block text-muted">{detail}</span> : null}
        </span>
      </label>
    </li>
  )
}

/**
 * 069 AI 대응 전략 초안: 저장된 원칙을 읽어 AI가 목표·전략·Task·위험을 제안하고, 사람이 골라 넣는다.
 * 넣은 것은 평소 편집처럼 자동 저장되고 검토·승인을 거친다
 */
export function ResponseAi({
  code,
  versionNo,
  value,
  onInsert,
  beforeRun,
}: {
  code: string
  versionNo: number
  value: RequirementResponse
  onInsert: (value: RequirementResponse) => void
  /** AI는 저장된 판을 읽으므로 먼저 저장한다 */
  beforeRun: () => Promise<boolean>
}) {
  const t = useTranslations('principles.editor.v2.sections.response.ai')
  const tr = useTranslations('principles.editor.v2.sections.response')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [picked, setPicked] = useState<Picked | null>(null)
  const [skipped, setSkipped] = useState(0)
  const run = useMutation({
    mutationFn: async () => {
      if (!(await beforeRun())) throw new Error('save-failed')
      return unwrap(
        api.POST('/api/v1/advisor/principles/{code}/versions/{versionNo}/response-draft', {
          params: { path: { code, versionNo } },
        }),
      )
    },
    onSuccess: (data) => {
      setDraft(data)
      setPicked(pickAll(data))
      setSkipped(0)
    },
  })

  const insert = (choice: Picked) => {
    if (!draft) return
    const out = insertSuggestion(value, draft, choice)
    onInsert(out.response)
    setSkipped(out.skipped)
    setDraft(null)
    setPicked(null)
  }
  const toggle = (list: SuggestionList, i: number) =>
    setPicked((p) =>
      p ? { ...p, [list]: p[list].includes(i) ? p[list].filter((j) => j !== i) : [...p[list], i] } : p,
    )

  return (
    <section aria-labelledby="response-ai-title" className="flex flex-col gap-3 rounded-2xl bg-primary/6 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 id="response-ai-title" className="flex items-center gap-1.5 text-sm font-black text-brand">
            <Sparkles aria-hidden className="size-4" />
            {t('title')}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-muted">{t('lead')}</p>
        </div>
        <Button
          type="button"
          size="sm"
          variant={draft ? 'outline' : 'primary'}
          disabled={run.isPending}
          onClick={() => run.mutate()}
          className="shrink-0 gap-1.5"
        >
          {run.isPending ? (
            <Loader2 aria-hidden className="size-4 animate-spin" />
          ) : (
            <Sparkles aria-hidden className="size-4" />
          )}
          {run.isPending ? t('running') : draft ? t('again') : t('run')}
        </Button>
      </div>

      {run.isError ? <Alert tone="error">{t(`errors.${errorKey(run.error)}`)}</Alert> : null}
      {skipped > 0 ? <Alert>{t('skipped', { n: skipped })}</Alert> : null}

      {draft && picked ? (
        <div className="flex flex-col gap-4 border-t border-primary/15 pt-3" aria-live="polite">
          <p className="text-xs text-muted">
            {draft.examples > 0 ? t('withExamples', { n: draft.examples }) : t('preview')}
          </p>
          {draft.goal ? (
            <div className="flex flex-col gap-1.5">
              <p className="text-xs font-bold text-muted">{tr('goal')}</p>
              <ul>
                <PickRow
                  checked={picked.goal}
                  onToggle={() => setPicked({ ...picked, goal: !picked.goal })}
                  title={draft.goal}
                  detail={value.goal ? t('replacesGoal') : ''}
                />
              </ul>
            </div>
          ) : null}
          {listsOf(draft, tr).map(({ list, label, rows }) =>
            rows.length > 0 ? (
              <div key={list} className="flex flex-col gap-1.5">
                <p className="text-xs font-bold text-muted">{label}</p>
                <ul className="flex flex-col gap-1.5">
                  {rows.map(([title, detail], i) => (
                    <PickRow
                      key={i}
                      checked={picked[list].includes(i)}
                      onToggle={() => toggle(list, i)}
                      title={title}
                      detail={detail}
                    />
                  ))}
                </ul>
              </div>
            ) : null,
          )}
          {draft.notes.length > 0 ? (
            <div className="rounded-xl border border-dashed px-3 py-2.5 text-xs leading-relaxed text-muted">
              <p className="font-bold">{t('notes')}</p>
              <ul className="mt-1 list-disc pl-4">
                {draft.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" onClick={() => insert(pickAll(draft))} className="gap-1.5">
              <Check aria-hidden className="size-4" />
              {t('insertAll')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pickedCount(picked) === 0}
              onClick={() => insert(picked)}
            >
              {t('insertPicked', { n: pickedCount(picked) })}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setDraft(null)
                setPicked(null)
              }}
              className="gap-1.5"
            >
              <X aria-hidden className="size-4" />
              {t('discard')}
            </Button>
          </div>
          <p className="text-[11px] text-muted">{t('reviewNote')}</p>
        </div>
      ) : null}
    </section>
  )
}
