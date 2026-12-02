import { Inject, Injectable } from '@nestjs/common'
import { canManageProject, type DivisionCode, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'

export type MemberRole = 'lead' | 'pm'

const LIMIT = 20

/**
 * 리드 아키텍트·PM 후보(spec FR-002). 리드는 그 부문·전사 공통 아키텍트, PM은 그 부문 수행팀·아키텍트·공통개발·영업.
 * 그 부문 프로젝트를 관리할 수 있는 사람만 조회한다.
 */
@Injectable()
export class MemberCandidates {
  constructor(@Inject(Database) private readonly db: Database) {}

  async list(actor: Subject, input: { division: DivisionCode; role: MemberRole; q?: string }) {
    if (!canManageProject(actor, input.division))
      throw new DomainError('forbidden', '이 부문의 프로젝트를 관리할 권한 없음')
    const divisions = input.role === 'lead' ? [input.division, 'COMMON'] : [input.division]
    const roles =
      input.role === 'lead'
        ? (['architect'] as const)
        : (['delivery', 'architect', 'common_dev', 'sales'] as const)
    const q = input.q?.trim()
    const rows = await this.db.client.user.findMany({
      where: {
        status: 'active',
        assignments: {
          some: { revokedAt: null, role: { in: [...roles] }, division: { code: { in: divisions } } },
        },
        ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
      },
      select: {
        id: true,
        name: true,
        jobTitle: true,
        team: { select: { name: true } },
        assignments: {
          where: { revokedAt: null, role: { in: [...roles] }, division: { code: { in: divisions } } },
          select: { role: true, architectArea: true },
        },
      },
      orderBy: { name: 'asc' },
      take: LIMIT,
    })
    return rows.map((u) => ({
      id: u.id,
      name: u.name,
      team: u.team.name,
      jobTitle: u.jobTitle,
      roles: [
        ...new Set(u.assignments.map((a) => (a.architectArea ? `${a.role}:${a.architectArea}` : a.role))),
      ],
    }))
  }
}
