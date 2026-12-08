import { Inject, Injectable } from '@nestjs/common'
import { authorizeAdmin, type Subject, withAdminReach } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { USER_ADMIN_REPOSITORY, type UserAdminRepository } from './user-admin.repository.js'
import { subjectOf, toUserDetail, type UserDetailView } from './user-view.js'

export type { DivisionView, RoleAssignmentView, TeamView } from './user-view.js'

export interface MeView extends UserDetailView {
  theme: 'light' | 'dark' | 'system'
  permissions: string[]
}

export function permissionsOf(subject: Subject): string[] {
  const admin = (['users.manage', 'taxonomy.manage', 'audit.read', 'technology.create'] as const).filter(
    (a) => authorizeAdmin(subject, a),
  )
  const roles = subject.active ? subject.assignments.map((a) => a.role) : []
  const architect = roles.includes('architect')
  // ADR-0021: 공통개발·수행팀은 ADR을 제안만 한다
  const proposer = !architect && (roles.includes('common_dev') || roles.includes('delivery'))
  return [
    ...admin,
    ...(architect ? ['principle.create', 'baseline.create', 'adr.create'] : []),
    ...(proposer ? ['adr.propose'] : []),
    // 005: 리뷰 요청(수행팀·아키텍트), 게이트 관리(관리자), 템플릿 편집(관리자·아키텍트)
    ...(architect || roles.includes('delivery') ? ['review.create'] : []),
    ...(roles.includes('admin') ? ['review.gate.manage'] : []),
    ...(architect || roles.includes('admin') ? ['review.template.edit'] : []),
    // 006: 회차 관리·평가표 편집(관리자·아키텍트), 수시 평가(아키텍트)
    ...(architect || roles.includes('admin')
      ? ['compliance.campaign.manage', 'compliance.template.edit']
      : []),
    ...(architect ? ['compliance.adhoc'] : []),
    // 007: 프로젝트 관리(관리자·아키텍트, 아키텍트는 자기 부문), AI 설정(관리자)
    ...(architect || roles.includes('admin') ? ['project.manage'] : []),
    ...(roles.includes('admin') ? ['ai.manage'] : []),
    // 048: 사내 지식 공백 지도
    ...(authorizeAdmin(subject, 'advisor.gaps.read') ? ['advisor.gaps.read'] : []),
  ]
}

@Injectable()
export class GetMeQuery {
  constructor(@Inject(USER_ADMIN_REPOSITORY) private readonly users: UserAdminRepository) {}

  async execute(userId: string): Promise<MeView> {
    const user = await this.users.find(userId)
    if (!user) throw new DomainError('unauthenticated', '사용자 없음')
    return {
      ...toUserDetail(user),
      theme: user.theme,
      permissions: permissionsOf(withAdminReach(subjectOf(user))),
    }
  }
}
