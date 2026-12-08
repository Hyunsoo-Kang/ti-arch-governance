import { DomainError } from '../errors/domain-error.js'
import type { AdminAction, ArtifactAction, ArtifactType } from './actions.js'
import {
  type ArchitectArea,
  type Assignment,
  type DivisionCode,
  hasRole,
  type Role,
  type Subject,
} from './subject.js'

export interface ArtifactResource {
  type: ArtifactType
  architectArea: ArchitectArea | null
  divisionCodes: readonly DivisionCode[]
  authorId: string
  ownerId: string
  participantIds: readonly string[]
  approved: boolean
}

export type ReadScope =
  | { kind: 'all' }
  | { kind: 'none' }
  | { kind: 'scoped'; userId: string; approvedIn: DivisionCode[]; unapprovedIn: DivisionCode[] }

const WRITABLE_TYPES: Partial<Record<Role, readonly ArtifactType[]>> = {
  architect: ['PRN', 'BSL', 'ADR', 'REV', 'CMP'],
  common_dev: ['BSL', 'ADR'],
  delivery: ['REV', 'CMP', 'ADR'],
}

const ADMIN_ACTION_ROLES: Record<AdminAction, readonly Role[]> = {
  'users.manage': ['admin'],
  'taxonomy.manage': ['admin'],
  'audit.read': ['admin', 'auditor'],
  'technology.create': ['admin', 'architect'],
  'technology.manage': ['admin'],
  'system.create': ['admin', 'architect', 'common_dev', 'delivery'],
  'system.manage': ['admin'],
  // 005: 게이트는 관리자, 체크리스트·결재선 틀은 관리자·아키텍트(FR-001~FR-003)
  'review.gate.manage': ['admin'],
  'review.template.edit': ['admin', 'architect'],
  // 006: 회차·평가표·결재선 틀은 관리자·아키텍트(FR-001·FR-005). 아키텍트 회차는 자기 부문만(모듈이 검사)
  'compliance.campaign.manage': ['admin', 'architect'],
  'compliance.template.edit': ['admin', 'architect'],
  // 007: 프로젝트는 관리자·아키텍트(아키텍트는 자기 부문만, canManageProject), AI 설정은 관리자(FR-023)
  'project.manage': ['admin', 'architect'],
  'ai.manage': ['admin'],
  // 048: 사내 지식 공백 지도 — 원칙·ADR을 쓰는 아키텍트(자기 부문), 관리자·감사자(전체)
  'advisor.gaps.read': ['admin', 'auditor', 'architect'],
}

function rolesIn(subject: Subject, division: DivisionCode): Assignment[] {
  return subject.assignments.filter(
    (a) => a.divisionCode === division || (division === 'COMMON' && a.role === 'common_dev'),
  )
}

function isInvolved(subject: Subject, resource: ArtifactResource): boolean {
  return (
    resource.authorId === subject.userId ||
    resource.ownerId === subject.userId ||
    resource.participantIds.includes(subject.userId)
  )
}

function rolesInAny(subject: Subject, divisions: readonly DivisionCode[]): Assignment[] {
  return divisions.flatMap((division) => rolesIn(subject, division))
}

function isArchitectInAny(subject: Subject, divisions: readonly DivisionCode[]): boolean {
  return divisions.some((division) => isDivisionArchitect(subject, division))
}

/** 영업에게 본문을 보이지 않는 유형: 리뷰(005 R8)·컴플라이언스 평가(006 C15) */
const PROGRESS_ONLY_TYPES: readonly ArtifactType[] = ['REV', 'CMP']

/** 결재 요청 이후 버전 상태. 그 부문 영업은 이 상태의 리뷰·평가만 진행 모양으로 본다 */
export const REQUESTED_STATUSES = ['in_review', 'approved', 'waived', 'rejected', 'superseded'] as const

export const isRequestedStatus = (status: string): boolean =>
  (REQUESTED_STATUSES as readonly string[]).includes(status)

/**
 * 리뷰(REV)·컴플라이언스 평가(CMP)는 영업에게 본문을 보이지 않는다(005 FR-031, 006 FR-041). 그 부문에서 영업 역할만 가진
 * 사용자는 일반 산출물 API로 읽을 수 없고, 영역 모듈의 진행 응답만 받는다.
 */
function readsReviewOnlyAsSales(subject: Subject, resource: ArtifactResource): boolean {
  return (
    PROGRESS_ONLY_TYPES.includes(resource.type) &&
    !isInvolved(subject, resource) &&
    seesReviewProgressOnly(subject, resource.divisionCodes)
  )
}

function canRead(subject: Subject, resource: ArtifactResource): boolean {
  if (hasRole(subject, 'admin') || hasRole(subject, 'auditor')) return true
  if (resource.authorId === subject.userId) return true
  if (readsReviewOnlyAsSales(subject, resource)) return false
  if (resource.approved) {
    // 작성·담당·검토에 참여한 사람은 확정본도 본다(다른 부문에서 검토자로 지정된 아키텍트 포함, ADR-0021)
    return (
      resource.divisionCodes.includes('COMMON') ||
      rolesInAny(subject, resource.divisionCodes).length > 0 ||
      isInvolved(subject, resource)
    )
  }
  return isInvolved(subject, resource) || isArchitectInAny(subject, resource.divisionCodes)
}

function canWrite(subject: Subject, resource: ArtifactResource): boolean {
  const writers = rolesInAny(subject, resource.divisionCodes).filter((a) =>
    WRITABLE_TYPES[a.role]?.includes(resource.type),
  )
  if (writers.length === 0) return false
  if (writers.some((a) => a.role === 'architect')) return true
  return isInvolved(subject, resource)
}

function canReview(subject: Subject, resource: ArtifactResource): boolean {
  const inScope = rolesInAny(subject, resource.divisionCodes).some(
    (a) =>
      a.role === 'architect' &&
      (resource.architectArea === null || a.architectArea === resource.architectArea),
  )
  // 지정 검토자(참여자)인 아키텍트도 검토한다: 검토자 요건(ADR-0021)으로 다른 부문·영역 아키텍트를 넣은 경우
  // (예: 금융 ADR이 전사 공통 기준선과 어긋나 공통 아키텍트가 검토자로 지정됨). 지정은 검토 공통 모듈이 자격을 검사한다.
  const designated =
    resource.participantIds.includes(subject.userId) &&
    subject.assignments.some((a) => a.role === 'architect')
  return inScope || designated
}

export function authorize(subject: Subject, action: ArtifactAction, resource: ArtifactResource): boolean {
  if (!subject.active) return false
  switch (action) {
    case 'artifact.read':
      return canRead(subject, resource)
    case 'artifact.write':
      return canWrite(subject, resource)
    case 'artifact.review':
      return canReview(subject, resource)
    case 'artifact.metadata':
      return canWrite(subject, resource) || isArchitectInAny(subject, resource.divisionCodes)
    case 'artifact.export':
      return canExport(subject) && canRead(subject, resource)
  }
}

/**
 * 반출 권한(모든 영역 공통, 2026-12-07 결정): 플랫폼 관리자이거나 어느 부문이든 아키텍트면, 읽을 수 있는 것만 반출한다.
 * 역할 조건은 여기 한 곳이고, 산출물 단위 판정(`artifact.export`)은 이 조건에 읽기 권한을 더한 것이다. 영역 모듈은
 * 읽을 수 있는 것만 모아 반출하거나 `artifact.export`로 하나씩 판정한다.
 */
export function canExport(subject: Subject): boolean {
  return subject.active && (hasRole(subject, 'admin') || hasRole(subject, 'architect'))
}

export function authorizeAdmin(subject: Subject, action: AdminAction): boolean {
  return subject.active && subject.assignments.some((a) => ADMIN_ACTION_ROLES[action].includes(a.role))
}

/** 리뷰를 진행 상태로만 보는 사용자인지(그 부문에서 영업 역할만, FR-031). 검색·목록이 ID·제목만 낼 때 쓴다 */
export function seesReviewProgressOnly(subject: Subject, divisionCodes: readonly DivisionCode[]): boolean {
  if (!subject.active || hasRole(subject, 'admin') || hasRole(subject, 'auditor')) return false
  const relevant = divisionCodes.includes('COMMON') ? subject.assignments : rolesInAny(subject, divisionCodes)
  return relevant.length > 0 && relevant.every((a) => a.role === 'sales')
}

/**
 * 영업 진행 모양으로 보이는 버전(005 FR-031·FR-035, 006 FR-041·FR-046): 그 부문 영업만인 사용자에게, 폐기되지 않은
 * 리뷰·평가의 결재 요청된 마지막 버전. 검색·프로젝트 허브·목록이 이 한 규칙을 쓴다.
 */
export function progressVersionOf<V extends { status: string }>(
  subject: Subject,
  divisionCodes: readonly DivisionCode[],
  source: { discarded: boolean; versions: readonly V[] },
): V | null {
  if (source.discarded || !seesReviewProgressOnly(subject, divisionCodes)) return null
  return source.versions.filter((v) => isRequestedStatus(v.status)).at(-1) ?? null
}

export function readScope(subject: Subject): ReadScope {
  if (!subject.active) return { kind: 'none' }
  if (hasRole(subject, 'admin') || hasRole(subject, 'auditor')) return { kind: 'all' }
  const approvedIn = new Set<DivisionCode>(['COMMON'])
  const unapprovedIn = new Set<DivisionCode>()
  for (const a of subject.assignments) {
    if (a.divisionCode) approvedIn.add(a.divisionCode)
    if (a.role === 'architect' && a.divisionCode) unapprovedIn.add(a.divisionCode)
  }
  return {
    kind: 'scoped',
    userId: subject.userId,
    approvedIn: [...approvedIn],
    unapprovedIn: [...unapprovedIn],
  }
}

/** 프로젝트 등록·수정·종료(007 FR-030): 관리자, 또는 그 부문의 아키텍트(영역 무관) */
export function canManageProject(subject: Subject, divisionCode: DivisionCode): boolean {
  return subject.active && (hasRole(subject, 'admin') || isDivisionArchitect(subject, divisionCode))
}

/** 그 부문에 아키텍트 역할이 있다(영역 무관) */
export function isDivisionArchitect(subject: Subject, division: DivisionCode): boolean {
  return (
    subject.active && subject.assignments.some((a) => a.role === 'architect' && a.divisionCode === division)
  )
}

/** 부문 정보(회차·현황판·시스템 화면)를 볼 수 있다. 전사 공통은 모든 로그인 사용자 */
export function seesDivision(subject: Subject, division: DivisionCode): boolean {
  if (!subject.active) return false
  if (hasRole(subject, 'admin') || hasRole(subject, 'auditor')) return true
  return division === 'COMMON' || subject.assignments.some((a) => a.divisionCode === division)
}

export function requireAdmin(subject: Subject, action: AdminAction): void {
  if (!authorizeAdmin(subject, action)) throw new DomainError('forbidden', `${action} 권한 없음`)
}
