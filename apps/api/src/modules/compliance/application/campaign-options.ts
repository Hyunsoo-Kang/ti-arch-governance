import { Inject, Injectable } from '@nestjs/common'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AssessmentRepository } from '../infrastructure/prisma-assessment.repository.js'
import { CampaignRepository, type CampaignRow } from '../infrastructure/prisma-campaign.repository.js'
import { AssessmentAssignees } from './assessment-assignees.js'
import { CampaignsService } from './campaigns.service.js'

const ASSIGNEE_OPTION_SYSTEMS_MAX = 200

interface DivisionPeople {
  architects: Map<string, string>
  delivery: Map<string, string>
}

const userList = (map: ReadonlyMap<string, string>) =>
  [...map].map(([userId, name]) => ({ id: userId, name, active: true }))

/** 회차 배정 표 선택지(FR-005·FR-009, research C16) */
@Injectable()
export class CampaignOptions {
  constructor(
    @Inject(CampaignsService) private readonly campaigns: CampaignsService,
    @Inject(CampaignRepository) private readonly campaignRows: CampaignRepository,
    @Inject(AssessmentRepository) private readonly assessments: AssessmentRepository,
    @Inject(AssessmentAssignees) private readonly assignees: AssessmentAssignees,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** 시스템마다 그 부문 아키텍트·수행팀과 기본 담당 */
  async assigneeOptions(actor: Subject, systemIds: readonly string[]) {
    requireAdmin(actor, 'compliance.campaign.manage')
    const result = []
    for (const id of systemIds.slice(0, ASSIGNEE_OPTION_SYSTEMS_MAX)) {
      const system = await this.assessments.system(id)
      if (!system) continue
      const users = await this.db.client.roleAssignment.findMany({
        where: {
          revokedAt: null,
          role: { in: ['architect', 'delivery'] },
          division: { code: system.divisionCode },
          user: { status: 'active' },
        },
        select: { role: true, user: { select: { id: true, name: true } } },
        orderBy: { user: { name: 'asc' } },
      })
      const pick = (role: string) => {
        const map = new Map<string, { id: string; name: string; active: boolean }>()
        for (const u of users.filter((x) => x.role === role)) map.set(u.user.id, { ...u.user, active: true })
        return [...map.values()]
      }
      const architects = pick('architect')
      result.push({
        systemId: system.id,
        systemName: system.name,
        division: system.divisionCode,
        active: system.active,
        architects,
        delivery: pick('delivery'),
        defaultAssessorId: architects[0]?.id ?? null,
        defaultSelfCheckerId: await this.assignees.defaultSelfChecker(system),
      })
    }
    return result
  }

  /**
   * 회차 대상 부문의 시스템 전부와 부문별 아키텍트·수행팀, 시스템별 기본 담당.
   * 시스템 수와 관계없이 쿼리 네 번으로 만든다(부문 시스템이 수백 개여도 한 번에 그린다).
   */
  async targetOptions(actor: Subject, id: string) {
    requireAdmin(actor, 'compliance.campaign.manage')
    const campaign = await this.campaigns.require(id)
    const targets = await this.campaignRows.targets(id)
    const systems = await this.db.client.system.findMany({
      where: {
        OR: [
          { division: { code: { in: campaign.divisionCodes } }, mergedIntoId: null, active: true },
          { id: { in: targets.map((t) => t.systemId) } },
        ],
      },
      select: { id: true, name: true, active: true, division: { select: { code: true } } },
      orderBy: { name: 'asc' },
    })
    const byDivision = await this.peopleByDivision(campaign)
    const latestAuthor = await this.latestReviewAuthors(systems.map((s) => s.id))
    return {
      people: [...byDivision].map(([division, entry]) => ({
        division,
        architects: userList(entry.architects),
        delivery: userList(entry.delivery),
      })),
      systems: systems.map((sys) => {
        const entry = byDivision.get(sys.division.code)
        const author = latestAuthor.get(sys.id)
        return {
          systemId: sys.id,
          systemName: sys.name,
          division: sys.division.code,
          active: sys.active,
          defaultAssessorId: entry ? ([...entry.architects.keys()][0] ?? null) : null,
          defaultSelfCheckerId: author && entry?.delivery.has(author) ? author : null,
        }
      }),
    }
  }

  private async peopleByDivision(campaign: CampaignRow): Promise<Map<string, DivisionPeople>> {
    const people = await this.db.client.roleAssignment.findMany({
      where: {
        revokedAt: null,
        role: { in: ['architect', 'delivery'] },
        division: { code: { in: campaign.divisionCodes } },
        user: { status: 'active' },
      },
      select: {
        role: true,
        division: { select: { code: true } },
        user: { select: { id: true, name: true } },
      },
      orderBy: { user: { name: 'asc' } },
    })
    const byDivision = new Map<string, DivisionPeople>()
    for (const code of campaign.divisionCodes)
      byDivision.set(code, { architects: new Map(), delivery: new Map() })
    for (const p of people) {
      const entry = p.division ? byDivision.get(p.division.code) : undefined
      if (!entry) continue
      const group = p.role === 'architect' ? entry.architects : entry.delivery
      group.set(p.user.id, p.user.name)
    }
    return byDivision
  }

  /** 기본 자가 점검 담당 후보: 시스템별 최신 리뷰를 만든 사람 */
  private async latestReviewAuthors(systemIds: readonly string[]): Promise<Map<string, string>> {
    const reviews = await this.db.client.review.findMany({
      where: { systemId: { in: [...systemIds] }, discardedAt: null },
      select: { systemId: true, artifact: { select: { authorId: true, createdAt: true } } },
    })
    const latest = new Map<string, { authorId: string; at: number }>()
    for (const r of reviews) {
      const at = r.artifact.createdAt.getTime()
      const prev = latest.get(r.systemId)
      if (!prev || prev.at < at) latest.set(r.systemId, { authorId: r.artifact.authorId, at })
    }
    return new Map([...latest].map(([systemId, { authorId }]) => [systemId, authorId]))
  }
}
