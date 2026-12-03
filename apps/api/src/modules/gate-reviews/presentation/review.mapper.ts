import type { ReviewDraftChange } from '../application/review-writer.js'
import type { RevReview } from '../application/review-profile.js'
import type { SaveReviewDraftDto } from './dto/review.dto.js'

type StageLine = Awaited<ReturnType<RevReview['stageCandidates']>>

export function toDraftChange(body: SaveReviewDraftDto): ReviewDraftChange {
  return {
    title: body.title,
    summary: body.summary,
    technologyIds: body.technologyIds,
    links: body.links.map((l) => ({ name: l.name, url: l.url })),
    answers: body.answers.map((a) => ({
      itemNo: a.itemNo,
      answer: a.answer,
      note: a.note,
      evidence: a.evidence.map((l) => ({ name: l.name, url: l.url })),
    })),
    grounds: body.grounds.map((g) => ({
      code: g.code,
      versionNo: g.versionNo,
      ...(g.itemNo ? { itemNo: g.itemNo } : {}),
    })),
  }
}

export function toStageCandidates(stages: StageLine) {
  return stages.map((s) => ({
    order: s.order,
    name: s.name,
    area: s.area,
    candidates: s.candidates.map((c) => ({ id: c.userId, name: c.name, active: true })),
  }))
}
