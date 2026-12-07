import { EXCEPTION_MAX_MONTHS, REASON_MIN as OWN_REASON_MIN, REASON_MAX as OWN_REASON_MAX } from '@tig/rules'
import type { Schemas } from '@tig/api-client'
import { kstToday } from '@/shared/lib/datetime'
import {
  addMonths,
  citationRefOf,
  type CitationView,
  type Item,
  JUDGMENT_NOTE_MIN,
  type JudgmentValue,
  parseVersionCitation,
} from './answer-rules'

export type ExceptionDraft = { kind: 'adr'; adr: string } | { kind: 'own'; reason: string; expiresOn: string }

export { EXCEPTION_MAX_MONTHS }

/** 서버 judgmentIssues·expiryProblem과 같은 규칙. 문제 없으면 null */
export function exceptionProblem(
  draft: ExceptionDraft | null,
  today: string,
): 'needChoice' | 'needAdr' | 'reasonShort' | 'needExpiry' | 'expiryRange' | null {
  if (!draft) return 'needChoice'
  if (draft.kind === 'adr') return draft.adr ? null : 'needAdr'
  if (draft.reason.trim().length < OWN_REASON_MIN) return 'reasonShort'
  if (!draft.expiresOn) return 'needExpiry'
  if (draft.expiresOn < today || draft.expiresOn > addMonths(today, EXCEPTION_MAX_MONTHS))
    return 'expiryRange'
  return null
}

export interface JudgmentDraft {
  value: JudgmentValue | null
  note: string
  citations: CitationView[]
  exception: ExceptionDraft | null
}

export const JUDGMENT_VALUES = ['compliant', 'noncompliant', 'exception', 'na'] as const

export function judgmentDraftOf(item: Item): JudgmentDraft {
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

export function judgmentInputOf(item: Item, d: JudgmentDraft): Schemas['JudgmentItemInputDto'] | null {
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

export type JudgmentProblem = 'needNote' | 'needException' | null
export function judgmentProblem(_item: Item, d: JudgmentDraft): JudgmentProblem {
  if (d.value && d.value !== 'compliant' && d.note.trim().length < JUDGMENT_NOTE_MIN) return 'needNote'
  if (d.value === 'exception' && exceptionProblem(d.exception, kstToday())) return 'needException'
  return null
}

export { OWN_REASON_MIN, OWN_REASON_MAX }
