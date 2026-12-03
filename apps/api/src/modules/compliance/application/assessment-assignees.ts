import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { invalidField } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import { isDivisionMember } from '../domain/campaign.js'
import { AssessmentRepository, type SystemRow } from '../infrastructure/prisma-assessment.repository.js'
import { isDivisionArchitect } from './access.js'

export type AssigneeKind = 'assessor' | 'self'

/** 평가 담당 = 시스템 부문 아키텍트, 자가 점검 담당 = 그 부문 수행팀(또는 아키텍트) */
@Injectable()
export class AssessmentAssignees {
  constructor(
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
    @Inject(AssessmentRepository) private readonly assessments: AssessmentRepository,
    @Inject(Database) private readonly db: Database,
  ) {}

  async checkAssessor(userId: string, system: SystemRow): Promise<Subject> {
    const subject = await this.subjects.load(userId)
    if (!subject?.active || !isDivisionArchitect(subject, system.divisionCode))
      throw invalidField('assessorId', `${system.name}: 평가 담당은 그 부문 아키텍트여야 합니다`)
    return subject
  }

  async checkSelfChecker(userId: string | null, system: SystemRow): Promise<void> {
    if (userId === null) return
    if (!(await this.eligible(userId, system, 'self')))
      throw invalidField('selfCheckerId', `${system.name}: 자가 점검 담당은 그 부문 수행팀이어야 합니다`)
  }

  /** 회차 대상 배정 검사(배정 표 문구) */
  async checkTargetAssignee(userId: string, system: SystemRow, kind: AssigneeKind): Promise<void> {
    if (await this.eligible(userId, system, kind)) return
    const field = kind === 'assessor' ? 'assessorId' : 'selfCheckerId'
    const rule = kind === 'assessor' ? '평가 담당은 그 부문 아키텍트' : '자가 점검 담당은 그 부문 수행팀'
    throw invalidField(field, `${system.name}: ${rule}여야 합니다`)
  }

  /** 기본 자가 점검 담당: 그 시스템의 최신 리뷰를 만든 사람(아직 그 부문 수행팀이면) */
  async defaultSelfChecker(system: SystemRow): Promise<string | null> {
    const family = await this.assessments.systemFamily(system.id)
    const latest = await this.db.client.review.findFirst({
      where: { systemId: { in: family }, discardedAt: null },
      orderBy: { artifact: { createdAt: 'desc' } },
      select: { artifact: { select: { authorId: true } } },
    })
    if (!latest) return null
    const subject = await this.subjects.load(latest.artifact.authorId)
    return subject && isDivisionMember(subject, system.divisionCode, 'delivery') ? subject.userId : null
  }

  private async eligible(userId: string, system: SystemRow, kind: AssigneeKind): Promise<boolean> {
    const subject = await this.subjects.load(userId)
    if (!subject?.active) return false
    const architect = isDivisionArchitect(subject, system.divisionCode)
    switch (kind) {
      case 'assessor':
        return architect
      case 'self':
        return architect || isDivisionMember(subject, system.divisionCode, 'delivery')
      default: {
        const unreachable: never = kind
        return unreachable
      }
    }
  }
}
