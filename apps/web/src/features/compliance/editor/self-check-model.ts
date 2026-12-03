import type { Schemas } from '@tig/api-client'
import { citationRefOf, cleanLinks, type Item } from './answer-rules'

export type SelfDraft = Item['self']

export const selfDraftOf = (item: Item): SelfDraft => ({
  answer: item.self.answer,
  note: item.self.note,
  links: item.self.links,
  citations: item.self.citations,
})

export const selfInputOf = (item: Item, d: SelfDraft): Schemas['SelfItemInputDto'] => ({
  key: item.key,
  self: {
    answer: d.answer,
    note: d.note,
    links: cleanLinks(d.links),
    citations: d.citations.map(citationRefOf),
  },
})

export type SelfProblem = 'needNote' | 'needEvidence' | null
export function selfProblem(item: Item, d: SelfDraft): SelfProblem {
  if ((d.answer === 'unmet' || d.answer === 'na') && d.note.trim().length === 0) return 'needNote'
  if (d.answer === 'met' && item.evidenceRequired && cleanLinks(d.links).length + d.citations.length === 0)
    return 'needEvidence'
  return null
}
