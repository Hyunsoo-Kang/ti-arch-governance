import { Inject, Injectable } from '@nestjs/common'
import { authorizeAdmin, hasRole, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import type { Stage } from '../domain/advice.js'
import { aggregateGaps, type ConcernGap } from '../domain/knowledge-gaps.js'
import { displayId } from '../domain/request.js'
import { GapStore } from '../infrastructure/gap.store.js'

const DAY_MS = 24 * 60 * 60 * 1000
/** 화면에 내는 관심사 수 — 맨 위 공백이 중요하고 긴 꼬리는 잡음이다 */
const MAX_ITEMS = 40
/** 관심사마다 열어 볼 수 있는 요청 링크 수 */
const MAX_LINKS = 5

export interface GapQuery {
  days: number
  division?: string
  stage?: Stage
}

/**
 * 048 사내 지식 공백 지도. 아키텍트는 자기 부문, 관리자·감사자는 전체를 본다.
 * 요청 원문·요청자는 내지 않고 관심사 이름·수·정해야 할 것 문장만 모은다. 요청 링크는 열 수 있는 사람(요청자·감사 권한)에게만
 */
@Injectable()
export class KnowledgeGapsQuery {
  constructor(@Inject(GapStore) private readonly store: GapStore) {}

  async execute(actor: Subject, query: GapQuery, now = new Date()) {
    if (!authorizeAdmin(actor, 'advisor.gaps.read'))
      throw new DomainError('forbidden', '지식 공백 지도 권한 없음')
    const scope = this.scopeOf(actor)
    if (query.division && scope && !scope.includes(query.division))
      throw new DomainError('forbidden', '아키텍트 부문 밖')
    const divisions = query.division ? [query.division] : scope
    const sources = await this.store.sources({
      since: new Date(now.getTime() - query.days * DAY_MS),
      divisions,
      ...(query.stage ? { stage: query.stage } : {}),
    })
    const gaps = aggregateGaps(sources)
    const auditor = authorizeAdmin(actor, 'audit.read')
    return {
      days: query.days,
      division: query.division ?? null,
      stage: query.stage ?? null,
      scope,
      requests: sources.length,
      concerns: gaps.length,
      /** 사내 기록 근거가 한 번도 없던 관심사 수 */
      uncovered: gaps.filter((g) => g.tiers.internal === 0).length,
      items: gaps.slice(0, MAX_ITEMS).map((g) => view(g, actor.userId, auditor)),
    }
  }

  /** 볼 수 있는 부문(null = 전체) */
  private scopeOf(actor: Subject): string[] | null {
    if (hasRole(actor, 'admin') || hasRole(actor, 'auditor')) return null
    const codes = actor.assignments.flatMap((a) =>
      a.role === 'architect' && a.divisionCode ? [a.divisionCode] : [],
    )
    return [...new Set(codes)]
  }
}

function view(g: ConcernGap, userId: string, auditor: boolean) {
  return {
    name: g.name,
    requests: g.requests,
    gapRequests: g.gapRequests,
    openRequests: g.openRequests,
    tiers: g.tiers,
    divisions: Object.entries(g.divisions)
      .sort((a, b) => b[1] - a[1])
      .map(([code, count]) => ({ code, count })),
    stages: g.stages,
    lastSeenAt: g.lastSeenAt.toISOString(),
    openItems: g.openItems,
    links: g.sources
      .filter((s) => auditor || s.requesterId === userId)
      .slice(0, MAX_LINKS)
      .map((s) => ({
        id: s.requestId,
        displayId: displayId(s.requestId),
        finishedAt: s.finishedAt.toISOString(),
      })),
  }
}
