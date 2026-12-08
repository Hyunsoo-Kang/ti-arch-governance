import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { ArtifactSummaries, type ArtifactSummarySource, summarizeArtifact } from '../../artifacts/index.js'
import { AdrFacts } from '../../decisions/index.js'
import type { StoredAdvice } from '../domain/advice.js'
import {
  adrStateOf,
  type FollowUp,
  type FollowUpAdr,
  type FollowUpLink,
  followUpOf,
  type FollowUpState,
} from '../domain/follow-up.js'
import { RequestAccess } from './request-access.js'

interface Source {
  id: string
  projectId: string | null
  advice: { sections: Partial<StoredAdvice['sections']> }
}

const EMPTY: FollowUp = { items: [], counts: { open: 0, drafting: 0, in_review: 0, decided: 0 } }

/**
 * 050 권고 이후 추적. ADR 상태는 저장하지 않고 볼 때마다 지금 상태로 읽는다(승인·반려가 바로 보이게).
 * ADR은 산출물 열람 규칙을 거친다 — 볼 수 없는 ADR은 이어지지 않은 것으로 친다.
 */
@Injectable()
export class AdviceFollowUpQuery {
  constructor(
    @Inject(RequestAccess) private readonly access: RequestAccess,
    @Inject(Database) private readonly db: Database,
    @Inject(ArtifactSummaries) private readonly summaries: ArtifactSummaries,
    @Inject(AdrFacts) private readonly adrFacts: AdrFacts,
  ) {}

  /** 권고 화면: 항목마다 이어진 ADR과 상태(요청을 볼 수 있는 사람) */
  async forRequest(actor: Subject, id: string): Promise<FollowUp> {
    const request = await this.access.visible(actor, id)
    if (request.kind !== 'advice' || request.status !== 'completed' || !request.advice) return EMPTY
    const results = await this.compute(actor, [
      { id: request.id, projectId: request.projectId, advice: request.advice.body },
    ])
    return results.get(request.id) ?? EMPTY
  }

  /**
   * 프로젝트 화면: 완료된 권고마다 상태별 수. 요청 열람은 호출 쪽(프로젝트 허브)이 이미 걸렀다.
   * 추적할 항목이 없는 권고는 빠진다
   */
  async countsFor(
    actor: Subject,
    requestIds: readonly string[],
  ): Promise<Map<string, Record<FollowUpState, number>>> {
    if (requestIds.length === 0) return new Map()
    const rows = await this.db.client.aiAdvice.findMany({
      where: { requestId: { in: [...requestIds] }, request: { kind: 'advice', status: 'completed' } },
      select: { requestId: true, body: true, request: { select: { projectId: true } } },
    })
    const results = await this.compute(
      actor,
      rows.map((r) => ({
        id: r.requestId,
        projectId: r.request.projectId,
        advice: r.body as unknown as StoredAdvice,
      })),
    )
    return new Map(
      [...results].filter(([, f]) => f.items.length > 0).map(([id, f]) => [id, f.counts] as const),
    )
  }

  private async compute(actor: Subject, sources: readonly Source[]): Promise<Map<string, FollowUp>> {
    const applications = await this.db.client.aiApplication.findMany({
      where: { requestId: { in: sources.map((s) => s.id) }, action: 'adr_draft_created' },
      select: { requestId: true, claimKeys: true, targetVersion: { select: { artifactId: true } } },
      orderBy: { createdAt: 'asc' },
    })
    const projectIds = [...new Set(sources.flatMap((s) => (s.projectId ? [s.projectId] : [])))]
    const [linkedRows, projectRows] = await Promise.all([
      applications.length > 0
        ? this.summaries.find({ type: 'ADR', ids: applications.map((a) => a.targetVersion.artifactId) })
        : Promise.resolve([]),
      projectIds.length > 0 ? this.summaries.find({ type: 'ADR', projectIds }) : Promise.resolve([]),
    ])
    const rows = new Map([...linkedRows, ...projectRows].map((r) => [r.id, r]))
    const superseded = await this.adrFacts.supersededIds([...rows.keys()])
    const adrs = new Map<string, FollowUpAdr>()
    for (const row of rows.values()) {
      const adr = this.adrOf(actor, row, superseded.has(row.id))
      if (adr) adrs.set(row.id, adr)
    }
    const byProject = await this.decidedByTechnology(projectRows, adrs)
    return new Map(
      sources.map((source) => {
        const links: FollowUpLink[] = applications.flatMap((a) => {
          const adr = a.requestId === source.id ? adrs.get(a.targetVersion.artifactId) : undefined
          return adr ? [{ claimKeys: a.claimKeys, adr }] : []
        })
        const byTech = source.projectId ? byProject.get(source.projectId) : undefined
        return [source.id, followUpOf(source.advice, links, byTech ?? new Map())] as const
      }),
    )
  }

  private adrOf(actor: Subject, row: ArtifactSummarySource, superseded: boolean): FollowUpAdr | null {
    const view = summarizeArtifact(actor, row)
    if (!view) return null
    const approved = view.approvedVersionNo !== null
    return {
      code: row.code,
      title: view.title,
      versionNo: approved ? (view.approvedVersionNo ?? view.latestVersionNo) : view.latestVersionNo,
      state: adrStateOf({ approved, superseded: superseded && approved, latestStatus: view.status }),
    }
  }

  /** 프로젝트 → 기술 id → 그 기술을 다룬 결정된 ADR(승인 버전의 관련 기술 기준) */
  private async decidedByTechnology(
    rows: readonly ArtifactSummarySource[],
    adrs: ReadonlyMap<string, FollowUpAdr>,
  ): Promise<Map<string, Map<string, FollowUpAdr[]>>> {
    const decided = rows.flatMap((row) => {
      const adr = adrs.get(row.id)
      const version = row.versions.find((v) => v.versionNo === row.approvedVersionNo)
      return adr?.state === 'decided' && version && row.projectId
        ? [{ projectId: row.projectId, versionId: version.id, adr }]
        : []
    })
    const techs = await this.adrFacts.technologyIds(decided.map((d) => d.versionId))
    const result = new Map<string, Map<string, FollowUpAdr[]>>()
    for (const d of decided) {
      const byTech = result.get(d.projectId) ?? new Map<string, FollowUpAdr[]>()
      for (const techId of techs.get(d.versionId) ?? [])
        byTech.set(techId, [...(byTech.get(techId) ?? []), d.adr])
      result.set(d.projectId, byTech)
    }
    return result
  }
}
