import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import { evidenceLabel, ReviewEvidence } from '../../gate-reviews/index.js'
import { differs, type ItemRule } from '../domain/answers.js'
import {
  type BaselineItem,
  type CitationRef,
  type CmpBody,
  isBaselineKey,
  type ItemRow,
  keyNo,
} from '../domain/cmp-body.js'
import type { TemplateItem } from '../domain/templates.js'
import { Grounds } from './grounds.js'
import { itemGroundsOf } from '../domain/item-grounds.js'

type Resolved = Awaited<ReturnType<ReviewEvidence['resolve']>>

interface ItemContext {
  rule: (key: string) => ItemRule
  templateItem: ReadonlyMap<number, TemplateItem>
  baselineOf: ReadonlyMap<string, BaselineItem>
  techName: ReadonlyMap<string, string>
  resolved: Resolved
}

/** 평가 항목 보기: 평가표 항목·기준선 대조 항목의 질문·근거·증빙 인용 상태 */
@Injectable()
export class AssessmentItemViews {
  constructor(
    @Inject(ReviewEvidence) private readonly evidence: ReviewEvidence,
    @Inject(Grounds) private readonly grounds: Grounds,
    @Inject(Database) private readonly db: Database,
  ) {}

  async technologyNames(body: CmpBody): Promise<Map<string, string>> {
    const techIds = [
      ...body.technologies.map((t) => t.technologyId),
      ...body.removedTechnologies.map((t) => t.technologyId),
      ...body.baselineItems.map((b) => b.technologyId),
    ]
    const techs = await this.db.client.technology.findMany({
      where: { id: { in: techIds } },
      select: { id: true, name: true },
    })
    return new Map(techs.map((t) => [t.id, t.name]))
  }

  async items(
    body: CmpBody,
    templateItems: readonly TemplateItem[],
    rule: (key: string) => ItemRule,
    techName: ReadonlyMap<string, string>,
  ) {
    const ctx: ItemContext = {
      rule,
      templateItem: new Map(templateItems.map((i) => [i.no, i])),
      baselineOf: new Map(body.baselineItems.map((b) => [`B-${b.no}`, b])),
      techName,
      resolved: await this.evidence.resolve(
        body.items.flatMap((i) => [...i.self.citations, ...i.judgment.citations]),
      ),
    }
    return Promise.all(body.items.map((item) => this.item(item, ctx)))
  }

  private async item(item: ItemRow, ctx: ItemContext) {
    const baseline = isBaselineKey(item.key) ? ctx.baselineOf.get(item.key) : undefined
    const t = isBaselineKey(item.key) ? undefined : ctx.templateItem.get(keyNo(item.key))
    const grounds = await this.grounds.views(itemGroundsOf(item.key, ctx.baselineOf, ctx.templateItem))
    const r = ctx.rule(item.key)
    const citationView = (c: CitationRef) => citationViewOf(c, ctx.resolved)
    return {
      key: item.key,
      kind: baseline ? ('baseline' as const) : ('template' as const),
      question: baseline ? baselineQuestion(baseline, ctx.techName) : (t?.question ?? ''),
      guide: t?.guide ?? null,
      required: r.required,
      evidenceRequired: r.evidenceRequired,
      area: t?.area ?? null,
      grounds,
      technology: baseline
        ? { id: baseline.technologyId, name: ctx.techName.get(baseline.technologyId) ?? '' }
        : null,
      level: baseline?.level ?? null,
      versionLabel: baseline?.versionLabel ?? null,
      adrCandidate: baseline?.adrCandidate ?? null,
      self: { ...item.self, citations: item.self.citations.map(citationView) },
      judgment: { ...item.judgment, citations: item.judgment.citations.map(citationView) },
      exception: item.exception,
      differs: differs(item.self.answer, item.judgment.value),
      groundChanged: grounds.some((g) => g.retired),
      prefill: item.prefill ?? null,
    }
  }
}

function baselineQuestion(baseline: BaselineItem, techName: ReadonlyMap<string, string>): string {
  const level = baseline.level === 'prohibited' ? '금지' : '퇴출 예정'
  return `${techName.get(baseline.technologyId) ?? '기술'}: ${level} 기술 사용`
}

function citationViewOf(c: CitationRef, resolved: Resolved) {
  const label = evidenceLabel(c)
  const r = resolved.get(label)
  return {
    ...c,
    label,
    title: r?.title ?? null,
    retired: r?.retired ?? true,
    currentStatus: r?.status ?? null,
    answer: r?.answer ?? null,
    severity: r?.severity ?? null,
  }
}
