import { DomainError } from '../../../shared/errors/domain-error.js'
import type { ListFilter } from '../application/assessment-queries.js'
import type { TechnologyChange } from '../application/technologies.js'
import type { CitationRef } from '../domain/cmp-body.js'
import type { ExceptionInput, JudgmentInput, SelfInput } from '../domain/item-merge.js'
import type {
  ExceptionInputDto,
  JudgmentItemInputDto,
  SaveJudgmentDto,
  SaveSelfCheckDto,
  SelfItemInputDto,
  TechnologyChangeDto,
} from './dto/assessment-input.dto.js'
import type { ListAssessmentsQueryDto } from './dto/assessment-list.dto.js'
import type { CitationRefDto } from './dto/common.dto.js'

export const citationRefsOf = (list: readonly CitationRefDto[] | undefined): CitationRef[] =>
  (list ?? []).map((c) => ({
    code: c.code,
    versionNo: c.versionNo,
    target: c.target,
    ...(c.no !== undefined ? { no: c.no } : {}),
  }))

export const technologyChangeOf = (t: TechnologyChangeDto | undefined): TechnologyChange | undefined =>
  t
    ? {
        add: t.add ?? [],
        remove: (t.remove ?? []).map((r) => ({ technologyId: r.technologyId, reason: r.reason })),
      }
    : undefined

export function listFilterOf(query: ListAssessmentsQueryDto): ListFilter {
  return {
    campaignId: query.campaignId,
    division: query.division,
    systemId: query.systemId,
    stage: query.stage,
    grade: query.grade,
    needsReview: query.needsReview,
    openActions: query.openActions,
    overdue: query.overdue,
    overdueActions: query.overdueActions,
    from: query.from,
    to: query.to,
    groundCode: query.groundCode,
    groundItemNo: query.groundItemNo,
    q: query.q,
  }
}

export function selfCheckChangeOf(body: SaveSelfCheckDto) {
  return { items: body.items?.map(selfInputOf), technologies: technologyChangeOf(body.technologies) }
}

export function judgmentChangeOf(body: SaveJudgmentDto) {
  return { items: body.items?.map(judgmentInputOf), technologies: technologyChangeOf(body.technologies) }
}

function selfInputOf(i: SelfItemInputDto): SelfInput {
  return {
    key: i.key,
    self: {
      answer: i.self.answer,
      note: i.self.note,
      links: (i.self.links ?? []).map((l) => ({ name: l.name, url: l.url })),
      citations: citationRefsOf(i.self.citations),
    },
  }
}

function judgmentInputOf(i: JudgmentItemInputDto): JudgmentInput {
  return {
    key: i.key,
    ...(i.judgment
      ? {
          judgment: {
            value: i.judgment.value,
            note: i.judgment.note,
            citations: citationRefsOf(i.judgment.citations),
          },
        }
      : {}),
    ...(i.exception === undefined
      ? {}
      : { exception: i.exception === null ? null : exceptionInputOf(i.exception) }),
  }
}

function exceptionInputOf(e: ExceptionInputDto): NonNullable<ExceptionInput> {
  switch (e.kind) {
    case 'adr':
      return { kind: 'adr', adr: citationRefsOf(e.adr ? [e.adr] : [])[0] ?? invalidAdr() }
    case 'own':
      return { kind: 'own', reason: e.reason ?? '', expiresOn: e.expiresOn ?? '' }
    default: {
      const unreachable: never = e.kind
      return unreachable
    }
  }
}

function invalidAdr(): never {
  throw new DomainError('validation', 'ADR 예외에는 ADR 인용이 필요합니다', {
    errors: [{ field: 'exception.adr', message: 'ADR 예외에는 ADR 인용이 필요합니다' }],
  })
}
