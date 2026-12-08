import { describe, expect, it } from 'vitest'
import {
  authorize,
  authorizeAdmin,
  type ArtifactResource,
  canExport,
  canManageProject,
  isDivisionArchitect,
  readScope,
  seesDivision,
} from './policy.js'
import { type Assignment, type Subject, withAdminReach } from './subject.js'

const subject = (assignments: Assignment[], overrides: Partial<Subject> = {}): Subject => ({
  userId: 'me',
  active: true,
  assignments,
  ...overrides,
})
const as = (
  role: Assignment['role'],
  divisionCode: Assignment['divisionCode'] = null,
  architectArea: Assignment['architectArea'] = null,
): Assignment => ({
  role,
  divisionCode,
  architectArea,
})

const approved = (overrides: Partial<ArtifactResource> = {}): ArtifactResource => ({
  type: 'ADR',
  architectArea: 'TA',
  divisionCodes: ['FIN'],
  authorId: 'other',
  ownerId: 'other',
  participantIds: [],
  approved: true,
  ...overrides,
})
const draft = (overrides: Partial<ArtifactResource> = {}) => approved({ approved: false, ...overrides })
const mine = (overrides: Partial<ArtifactResource> = {}) =>
  draft({ authorId: 'me', ownerId: 'me', ...overrides })

describe('권한 정책 (contracts/kernel.md)', () => {
  it('비활성 사용자는 무엇도 할 수 없다', () => {
    const s = subject([as('admin')], { active: false })
    expect(authorize(s, 'artifact.read', approved())).toBe(false)
    expect(authorizeAdmin(s, 'users.manage')).toBe(false)
  })

  describe('admin', () => {
    const s = subject([as('admin')])
    it('전체를 조회하고 사용자·분류를 관리한다', () => {
      expect(authorize(s, 'artifact.read', draft({ divisionCodes: ['AIR'] }))).toBe(true)
      expect(authorizeAdmin(s, 'users.manage')).toBe(true)
      expect(authorizeAdmin(s, 'taxonomy.manage')).toBe(true)
      expect(authorizeAdmin(s, 'audit.read')).toBe(true)
    })
    it('역할 판정 자체는 관리자에게 작성·승인을 주지 않는다 — 관리자 범위는 withAdminReach가 더한다', () => {
      expect(authorize(s, 'artifact.write', draft())).toBe(false)
      expect(authorize(s, 'artifact.review', draft())).toBe(false)
      expect(authorize(s, 'artifact.export', approved())).toBe(true)
    })
    it('withAdminReach를 거친 관리자는 모든 부문·영역에서 작성·검토하고 부문을 관리한다', () => {
      const reach = withAdminReach(s)
      for (const divisionCodes of [['FIN'], ['AIR', 'MOB'], ['COMMON']] as const) {
        expect(authorize(reach, 'artifact.write', draft({ divisionCodes, type: 'ADR' }))).toBe(true)
        expect(authorize(reach, 'artifact.review', draft({ divisionCodes, architectArea: 'DA' }))).toBe(true)
      }
      expect(isDivisionArchitect(reach, 'LOG')).toBe(true)
      expect(withAdminReach(subject([as('admin')], { active: false })).assignments).toHaveLength(1)
      expect(withAdminReach(subject([as('architect')])).assignments).toHaveLength(1)
    })
  })

  describe('auditor', () => {
    const s = subject([as('auditor')])
    it('전체 조회와 감사 이력만 가능하다', () => {
      expect(authorize(s, 'artifact.read', draft({ divisionCodes: ['MOB'] }))).toBe(true)
      expect(authorizeAdmin(s, 'audit.read')).toBe(true)
      expect(authorizeAdmin(s, 'users.manage')).toBe(false)
      expect(authorize(s, 'artifact.write', draft())).toBe(false)
      expect(authorize(s, 'artifact.export', approved())).toBe(false)
    })
  })

  describe('역할 미지정 (FR-010)', () => {
    const s = subject([])
    it('전사 공통 승인 버전만 조회한다', () => {
      expect(authorize(s, 'artifact.read', approved({ divisionCodes: ['COMMON'] }))).toBe(true)
      expect(authorize(s, 'artifact.read', draft({ divisionCodes: ['COMMON'] }))).toBe(false)
      expect(authorize(s, 'artifact.read', approved({ divisionCodes: ['FIN'] }))).toBe(false)
      expect(authorize(s, 'artifact.write', draft({ divisionCodes: ['COMMON'], authorId: 'me' }))).toBe(false)
    })
  })

  describe('부문 역할 (FR-013, FR-014)', () => {
    it('부문 데이터는 그 부문 권한이 있어야 본다', () => {
      const s = subject([as('delivery', 'FIN')])
      expect(authorize(s, 'artifact.read', approved({ divisionCodes: ['FIN'] }))).toBe(true)
      expect(authorize(s, 'artifact.read', approved({ divisionCodes: ['AIR'] }))).toBe(false)
    })
    it('전사 공통 승인 산출물은 활성 사용자 누구나 본다', () => {
      expect(
        authorize(subject([as('delivery', 'FIN')]), 'artifact.read', approved({ divisionCodes: ['COMMON'] })),
      ).toBe(true)
    })
    it('아키텍트는 부문 안에서 모든 유형을 작성하고 초안을 본다', () => {
      const s = subject([as('architect', 'FIN', 'TA')])
      expect(authorize(s, 'artifact.write', draft({ type: 'PRN' }))).toBe(true)
      expect(authorize(s, 'artifact.read', draft())).toBe(true)
      expect(authorize(s, 'artifact.export', approved())).toBe(true)
      expect(authorize(s, 'artifact.export', approved({ divisionCodes: ['AIR'] }))).toBe(false)
    })
    it('공통개발은 기준선·ADR만 제안하고 전사 공통에서도 쓸 수 있다', () => {
      const s = subject([as('common_dev', 'LOG')])
      expect(authorize(s, 'artifact.write', mine({ type: 'BSL', divisionCodes: ['LOG'] }))).toBe(true)
      expect(authorize(s, 'artifact.write', mine({ type: 'ADR', divisionCodes: ['COMMON'] }))).toBe(true)
      expect(authorize(s, 'artifact.write', mine({ type: 'PRN', divisionCodes: ['LOG'] }))).toBe(false)
      expect(authorize(s, 'artifact.review', draft({ type: 'BSL', divisionCodes: ['LOG'] }))).toBe(false)
      expect(authorize(s, 'artifact.export', approved({ divisionCodes: ['LOG'] }))).toBe(false)
    })
    it('수행팀은 리뷰 요청·체크리스트 응답과 자기 부문 ADR 제안만 작성한다(ADR-0021)', () => {
      const s = subject([as('delivery', 'FIN')])
      expect(authorize(s, 'artifact.write', mine({ type: 'REV' }))).toBe(true)
      expect(authorize(s, 'artifact.write', mine({ type: 'CMP' }))).toBe(true)
      expect(authorize(s, 'artifact.write', mine({ type: 'ADR' }))).toBe(true)
      expect(authorize(s, 'artifact.write', mine({ type: 'ADR', divisionCodes: ['AIR'] }))).toBe(false)
      expect(authorize(s, 'artifact.write', mine({ type: 'ADR', divisionCodes: ['COMMON'] }))).toBe(false)
      expect(authorize(s, 'artifact.write', mine({ type: 'PRN' }))).toBe(false)
      expect(authorize(s, 'artifact.write', mine({ type: 'BSL' }))).toBe(false)
      expect(authorize(s, 'artifact.review', draft({ type: 'ADR' }))).toBe(false)
    })
    it('작성 권한이 있어도 남의 초안은 작성자·담당자·참여자가 아니면 볼 수 없다(FR-015a)', () => {
      const s = subject([as('delivery', 'FIN')])
      expect(authorize(s, 'artifact.read', draft({ type: 'REV' }))).toBe(false)
      expect(authorize(s, 'artifact.read', draft({ type: 'REV', participantIds: ['me'] }))).toBe(true)
      expect(authorize(s, 'artifact.write', draft({ type: 'REV', ownerId: 'me' }))).toBe(true)
    })
  })

  describe('영업', () => {
    const s = subject([as('sales', 'AIR')])
    it('부문의 승인 버전만 보고 아무것도 작성하지 않는다', () => {
      expect(authorize(s, 'artifact.read', approved({ divisionCodes: ['AIR'] }))).toBe(true)
      expect(authorize(s, 'artifact.read', draft({ divisionCodes: ['AIR'] }))).toBe(false)
      expect(authorize(s, 'artifact.write', draft({ divisionCodes: ['AIR'], type: 'REV' }))).toBe(false)
    })
  })

  describe('작성자 (FR-011)', () => {
    it('부문 권한이 없어져도 본인 작성 산출물은 읽기 전용으로 본다', () => {
      const s = subject([as('architect', 'LOG', 'TA')])
      const mine = draft({ divisionCodes: ['FIN'], authorId: 'me', ownerId: 'me' })
      expect(authorize(s, 'artifact.read', mine)).toBe(true)
      expect(authorize(s, 'artifact.write', mine)).toBe(false)
      expect(authorize(s, 'artifact.metadata', mine)).toBe(false)
    })
  })

  describe('겸직', () => {
    it('자원의 부문에 해당하는 부여만 쓴다', () => {
      const s = subject([as('architect', 'FIN', 'TA'), as('delivery', 'AIR')])
      expect(authorize(s, 'artifact.write', draft({ divisionCodes: ['FIN'], type: 'PRN' }))).toBe(true)
      expect(authorize(s, 'artifact.write', draft({ divisionCodes: ['AIR'], type: 'PRN' }))).toBe(false)
      expect(authorize(s, 'artifact.read', draft({ divisionCodes: ['AIR'] }))).toBe(false)
    })
  })

  describe('영역 승인', () => {
    it('아키텍트는 자기 영역 산출물만 검토·승인한다', () => {
      const s = subject([as('architect', 'FIN', 'TA')])
      expect(authorize(s, 'artifact.review', draft({ architectArea: 'TA' }))).toBe(true)
      expect(authorize(s, 'artifact.review', draft({ architectArea: 'AA' }))).toBe(false)
      expect(authorize(s, 'artifact.review', draft({ architectArea: null }))).toBe(true)
      expect(authorize(s, 'artifact.review', draft({ divisionCodes: ['AIR'] }))).toBe(false)
    })

    it('지정 검토자로 참여한 다른 부문 아키텍트도 검토한다(ADR-0021 검토자 요건)', () => {
      const common = subject([as('architect', 'COMMON', 'TA')])
      expect(authorize(common, 'artifact.review', draft({ divisionCodes: ['FIN'] }))).toBe(false)
      expect(
        authorize(common, 'artifact.review', draft({ divisionCodes: ['FIN'], participantIds: ['me'] })),
      ).toBe(true)
      // 확정 뒤에도 참여한 검토자는 그 확정본을 본다
      expect(
        authorize(common, 'artifact.read', approved({ divisionCodes: ['FIN'], participantIds: ['me'] })),
      ).toBe(true)
      expect(authorize(common, 'artifact.read', approved({ divisionCodes: ['FIN'] }))).toBe(false)
      // 아키텍트가 아니면 참여자여도 검토하지 못한다
      const sales = subject([as('sales', 'FIN')])
      expect(authorize(sales, 'artifact.review', draft({ participantIds: ['me'] }))).toBe(false)
    })
  })

  describe('재검토 필요 표시', () => {
    it('승인 버전은 표시와 무관하게 영업·역할 미지정에게 계속 보인다', () => {
      const flagged = approved({ divisionCodes: ['COMMON'] })
      expect(authorize(subject([]), 'artifact.read', flagged)).toBe(true)
      expect(authorize(subject([as('sales', 'FIN')]), 'artifact.read', flagged)).toBe(true)
    })
  })

  describe('readScope', () => {
    it('목록 조회 조건을 같은 규칙으로 만든다', () => {
      expect(readScope(subject([as('auditor')]))).toEqual({ kind: 'all' })
      expect(readScope(subject([]))).toEqual({
        kind: 'scoped',
        userId: 'me',
        approvedIn: ['COMMON'],
        unapprovedIn: [],
      })
      expect(readScope(subject([as('architect', 'FIN', 'TA'), as('sales', 'AIR')]))).toEqual({
        kind: 'scoped',
        userId: 'me',
        approvedIn: ['COMMON', 'FIN', 'AIR'],
        unapprovedIn: ['FIN'],
      })
      expect(readScope(subject([], { active: false }))).toEqual({ kind: 'none' })
    })
  })

  describe('여러 부문 산출물 (ADR-0019)', () => {
    const finAir = (overrides: Partial<ArtifactResource> = {}) =>
      approved({ type: 'PRN', divisionCodes: ['FIN', 'AIR'], ...overrides })

    it('부문 중 하나라도 권한이 있으면 승인본을 본다', () => {
      expect(authorize(subject([as('sales', 'FIN')]), 'artifact.read', finAir())).toBe(true)
      expect(authorize(subject([as('sales', 'AIR')]), 'artifact.read', finAir())).toBe(true)
      expect(authorize(subject([as('sales', 'LOG')]), 'artifact.read', finAir())).toBe(false)
    })

    it('승인 전 버전은 부문 중 하나의 아키텍트가 본다', () => {
      expect(
        authorize(subject([as('architect', 'AIR', 'DA')]), 'artifact.read', finAir({ approved: false })),
      ).toBe(true)
      expect(authorize(subject([as('delivery', 'AIR')]), 'artifact.read', finAir({ approved: false }))).toBe(
        false,
      )
    })

    it('검토는 부문 중 하나에서 같은 영역의 아키텍트만 한다', () => {
      expect(authorize(subject([as('architect', 'AIR', 'TA')]), 'artifact.review', finAir())).toBe(true)
      expect(authorize(subject([as('architect', 'AIR', 'AA')]), 'artifact.review', finAir())).toBe(false)
      expect(authorize(subject([as('architect', 'LOG', 'TA')]), 'artifact.review', finAir())).toBe(false)
    })

    it('작성·메타데이터·반출도 부문 중 하나에서 판정한다', () => {
      const airArchitect = subject([as('architect', 'AIR', 'TA')])
      expect(authorize(airArchitect, 'artifact.write', finAir({ approved: false }))).toBe(true)
      expect(authorize(airArchitect, 'artifact.metadata', finAir())).toBe(true)
      expect(authorize(airArchitect, 'artifact.export', finAir())).toBe(true)
      expect(authorize(subject([as('architect', 'LOG', 'TA')]), 'artifact.export', finAir())).toBe(false)
    })
  })

  describe('반출: 읽을 수 있으면 반출 (2026-12-07 결정, 모든 영역 공통)', () => {
    const principle = (overrides: Partial<ArtifactResource> = {}) =>
      approved({ type: 'PRN', architectArea: null, ...overrides })

    it('다른 부문 아키텍트도 읽을 수 있는 원칙은 반출한다', () => {
      const finArchitect = subject([as('architect', 'FIN', 'TA')])
      expect(authorize(finArchitect, 'artifact.export', principle({ divisionCodes: ['COMMON'] }))).toBe(true)
      expect(
        authorize(
          finArchitect,
          'artifact.export',
          principle({ participantIds: ['me'], divisionCodes: ['AIR'] }),
        ),
      ).toBe(true)
    })

    it('아키텍트·관리자가 아니면 읽을 수 있어도 반출하지 못한다', () => {
      const delivery = subject([as('delivery', 'FIN')])
      expect(authorize(delivery, 'artifact.read', principle())).toBe(true)
      expect(authorize(delivery, 'artifact.export', principle())).toBe(false)
      expect(canExport(delivery)).toBe(false)
    })

    it('읽을 수 없는 것은 아키텍트도 반출하지 못한다', () => {
      const finArchitect = subject([as('architect', 'FIN', 'TA')])
      expect(authorize(finArchitect, 'artifact.read', principle({ divisionCodes: ['AIR'] }))).toBe(false)
      expect(authorize(finArchitect, 'artifact.export', principle({ divisionCodes: ['AIR'] }))).toBe(false)
    })

    it('역할 조건은 관리자 또는 어느 부문이든 아키텍트, 비활성은 불가', () => {
      expect(canExport(subject([as('admin')]))).toBe(true)
      expect(canExport(subject([as('architect', 'LOG', 'AA')]))).toBe(true)
      expect(canExport(subject([as('architect', 'LOG', 'AA')], { active: false }))).toBe(false)
      expect(canExport(subject([as('auditor')]))).toBe(false)
    })
  })

  describe('리뷰(REV) 영업 가림 (005 FR-031, R8)', () => {
    const review = (overrides: Partial<ArtifactResource> = {}) =>
      approved({ type: 'REV', architectArea: null, ...overrides })

    it('그 부문에서 영업 역할만 가진 사용자는 승인된 리뷰도 읽을 수 없다', () => {
      expect(authorize(subject([as('sales', 'FIN')]), 'artifact.read', review())).toBe(false)
      expect(
        authorize(subject([as('sales', 'FIN')]), 'artifact.read', review({ divisionCodes: ['COMMON'] })),
      ).toBe(false)
    })

    it('같은 부문 수행팀·아키텍트, 영업이면서 아키텍트인 사용자는 기존 규칙대로 읽는다', () => {
      expect(authorize(subject([as('delivery', 'FIN')]), 'artifact.read', review())).toBe(true)
      expect(authorize(subject([as('architect', 'FIN', 'TA')]), 'artifact.read', review())).toBe(true)
      expect(
        authorize(subject([as('sales', 'FIN'), as('architect', 'FIN', 'AA')]), 'artifact.read', review()),
      ).toBe(true)
    })

    it('영업 가림은 리뷰·컴플라이언스 평가에만 적용된다', () => {
      expect(authorize(subject([as('sales', 'FIN')]), 'artifact.read', approved())).toBe(true)
    })
  })

  describe('컴플라이언스 평가(CMP) 영업 가림 (006 FR-041, C15)', () => {
    const assessment = (overrides: Partial<ArtifactResource> = {}) =>
      approved({ type: 'CMP', architectArea: null, ...overrides })

    it('그 부문에서 영업 역할만 가진 사용자는 CMP를 읽을 수 없다', () => {
      expect(authorize(subject([as('sales', 'FIN')]), 'artifact.read', assessment())).toBe(false)
      expect(authorize(subject([as('sales', 'FIN')]), 'artifact.export', assessment())).toBe(false)
    })

    it('같은 부문 수행팀·아키텍트·감사자, 영업이면서 아키텍트인 사용자는 읽는다', () => {
      expect(authorize(subject([as('delivery', 'FIN')]), 'artifact.read', assessment())).toBe(true)
      expect(authorize(subject([as('architect', 'FIN', 'TA')]), 'artifact.read', assessment())).toBe(true)
      expect(authorize(subject([as('auditor')]), 'artifact.read', assessment())).toBe(true)
      expect(
        authorize(subject([as('sales', 'FIN'), as('architect', 'FIN', 'AA')]), 'artifact.read', assessment()),
      ).toBe(true)
    })

    it('REV 규칙은 그대로다', () => {
      const review = approved({ type: 'REV', architectArea: null })
      expect(authorize(subject([as('sales', 'FIN')]), 'artifact.read', review)).toBe(false)
      expect(authorize(subject([as('delivery', 'FIN')]), 'artifact.read', review)).toBe(true)
    })
  })

  describe('프로젝트·AI 관리 (007)', () => {
    it('프로젝트는 관리자와 그 부문 아키텍트만 관리한다(research R9)', () => {
      expect(canManageProject(subject([as('admin')]), 'FIN')).toBe(true)
      expect(canManageProject(subject([as('architect', 'FIN', 'TA')]), 'FIN')).toBe(true)
      expect(canManageProject(subject([as('architect', 'AIR', 'TA')]), 'FIN')).toBe(false)
      expect(canManageProject(subject([as('delivery', 'FIN')]), 'FIN')).toBe(false)
      expect(canManageProject(subject([as('admin')], { active: false }), 'FIN')).toBe(false)
      expect(authorizeAdmin(subject([as('architect', 'FIN', 'TA')]), 'project.manage')).toBe(true)
      expect(authorizeAdmin(subject([as('delivery', 'FIN')]), 'project.manage')).toBe(false)
    })

    it('AI 설정은 관리자만 바꾼다(FR-023)', () => {
      expect(authorizeAdmin(subject([as('admin')]), 'ai.manage')).toBe(true)
      expect(authorizeAdmin(subject([as('architect', 'FIN', 'TA')]), 'ai.manage')).toBe(false)
      expect(authorizeAdmin(subject([as('auditor')]), 'ai.manage')).toBe(false)
    })
  })

  describe('부문 단위 판정(리뷰·컴플라이언스 공용)', () => {
    it('부문 아키텍트는 영역과 무관하게 그 부문 배정만 본다', () => {
      expect(isDivisionArchitect(subject([as('architect', 'FIN', 'AA')]), 'FIN')).toBe(true)
      expect(isDivisionArchitect(subject([as('architect', 'AIR', 'TA')]), 'FIN')).toBe(false)
      expect(isDivisionArchitect(subject([as('delivery', 'FIN')]), 'FIN')).toBe(false)
      expect(isDivisionArchitect(subject([as('admin')]), 'FIN')).toBe(false)
      expect(isDivisionArchitect(subject([as('architect', 'FIN', 'TA')], { active: false }), 'FIN')).toBe(
        false,
      )
    })

    it('부문 정보는 그 부문 사용자·관리자·감사자가 보고, 전사 공통은 모두가 본다', () => {
      expect(seesDivision(subject([as('sales', 'FIN')]), 'FIN')).toBe(true)
      expect(seesDivision(subject([as('sales', 'FIN')]), 'AIR')).toBe(false)
      expect(seesDivision(subject([as('sales', 'FIN')]), 'COMMON')).toBe(true)
      expect(seesDivision(subject([as('auditor')]), 'AIR')).toBe(true)
      expect(seesDivision(subject([as('admin')], { active: false }), 'COMMON')).toBe(false)
    })
  })
})
