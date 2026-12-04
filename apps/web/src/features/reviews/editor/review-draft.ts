import { TITLE_MAX, REVIEW_SUMMARY_MAX as SUMMARY_MAX, TECHNOLOGIES_MAX } from '@tig/rules'
import type { Schemas } from '@tig/api-client'
import type { DraftAnswer } from '../checklist-answers'
import { cleanLinks, type LinkItem } from '../link-list-editor'
import type { GroundPick } from '../review-grounds-picker'

type Version = Schemas['ReviewVersionDto']

export interface Draft {
  title: string
  summary: string
  technologies: { id: string; name: string }[]
  links: LinkItem[]
  answers: DraftAnswer[]
  grounds: GroundPick[]
}

export function draftOf(version: Version): Draft {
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

export function bodyOf(draft: Draft) {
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

export { TITLE_MAX, SUMMARY_MAX, TECHNOLOGIES_MAX }
