import {
  affectedSections,
  type ItemStatus,
  pending,
  type ReleaseItem,
  type StoredItem,
  warningTotal,
} from '../domain/proposal-followup.js'
import type { StoredOutline } from '../domain/proposal.js'
import type { ReleaseRecord } from '../infrastructure/proposal-followup.store.js'

/** 가정·질문 한 줄(골격 + 상태). 상태가 없으면 미확인/미답 */
export interface ItemView {
  key: string
  kind: 'assumption' | 'question'
  text: string
  status: ItemStatus
  content: string | null
  documentId: string | null
  note: string | null
  pending: boolean
  sections: string[]
  updatedAt: string | null
}

/** 골격의 가정·질문에 상태를 얹는다. sections는 지금 본문 기준 영향 장 */
export function itemViews(
  outline: StoredOutline,
  items: readonly StoredItem[],
  sections: readonly { key: string; body: string }[],
): ItemView[] {
  const byKey = new Map(items.map((i) => [i.key, i]))
  const one = (key: string, kind: 'assumption' | 'question', text: string): ItemView => {
    const s = byKey.get(key)
    return {
      key,
      kind,
      text,
      status: s?.status ?? 'open',
      content: s?.content ?? null,
      documentId: s?.documentId ?? null,
      note: s?.note ?? null,
      pending: s ? pending(s) : false,
      sections: affectedSections(key, outline, sections),
      updatedAt: s?.updatedAt.toISOString() ?? null,
    }
  }
  return [
    ...outline.assumptions.map((a) => one(a.key, 'assumption', a.statement)),
    ...outline.questions.map((q) => one(q.key, 'question', q.question)),
  ]
}

export const releaseItemsOf = (views: readonly ItemView[]): ReleaseItem[] =>
  views.map((v) => ({
    key: v.key,
    kind: v.kind,
    status: v.status,
    content: v.content,
    documentId: v.documentId,
    note: v.note,
  }))

export const releaseSummary = (r: ReleaseRecord, names: ReadonlyMap<string, string>) => ({
  number: r.number,
  note: r.note,
  createdAt: r.createdAt.toISOString(),
  finalizedBy: names.get(r.finalizedBy) ?? null,
  warnings: r.warnings,
  warningTotal: warningTotal(r.warnings),
})
