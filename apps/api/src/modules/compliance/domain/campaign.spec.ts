import { describe, expect, it } from 'vitest'
import type { Assignment, Subject } from '../../../shared/authz/index.js'
import {
  canManageCampaign,
  checkCampaignDivisions,
  checkCampaignName,
  checkCampaignTransition,
  checkDueOn,
  checkTarget,
} from './campaign.js'

const subject = (assignments: Assignment[]): Subject => ({ userId: 'me', active: true, assignments })
const as = (role: Assignment['role'], divisionCode: Assignment['divisionCode'] = null): Assignment => ({
  role,
  divisionCode,
  architectArea: role === 'architect' ? 'TA' : null,
})

describe('평가 회차 (data-model ComplianceCampaign·ComplianceCampaignTarget)', () => {
  it('ComplianceCampaign.status: draft → open → closed만 된다', () => {
    expect(() => checkCampaignTransition('draft', 'open')).not.toThrow()
    expect(() => checkCampaignTransition('open', 'closed')).not.toThrow()
    expect(() => checkCampaignTransition('draft', 'closed')).toThrow()
    expect(() => checkCampaignTransition('closed', 'open')).toThrow()
    expect(() => checkCampaignTransition('open', 'draft')).toThrow()
  })

  it('ComplianceCampaign.divisionCodes: 아키텍트는 자기 부문만, 관리자는 모두', () => {
    const finArchitect = subject([as('architect', 'FIN')])
    expect(checkCampaignDivisions(finArchitect, ['FIN', 'FIN'])).toEqual(['FIN'])
    expect(() => checkCampaignDivisions(finArchitect, ['FIN', 'AIR'])).toThrow()
    expect(checkCampaignDivisions(subject([as('admin')]), ['FIN', 'AIR'])).toEqual(['FIN', 'AIR'])
    expect(() => checkCampaignDivisions(subject([as('admin')]), [])).toThrow()
    expect(() => checkCampaignDivisions(subject([as('admin')]), ['XYZ'])).toThrow()
  })

  it('회차 관리: 관리자 또는 대상 부문을 모두 맡은 아키텍트', () => {
    expect(canManageCampaign(subject([as('architect', 'FIN')]), ['FIN'])).toBe(true)
    expect(canManageCampaign(subject([as('architect', 'FIN')]), ['FIN', 'AIR'])).toBe(false)
    expect(canManageCampaign(subject([as('delivery', 'FIN')]), ['FIN'])).toBe(false)
    expect(canManageCampaign(subject([as('admin')]), ['AIR'])).toBe(true)
  })

  it('ComplianceCampaignTarget.systemId: 회차 대상 부문 소속의 사용 중 시스템', () => {
    const campaign = { divisionCodes: ['FIN' as const] }
    expect(() => checkTarget(campaign, { name: '여신', divisionCode: 'FIN', active: true })).not.toThrow()
    expect(() => checkTarget(campaign, { name: '항공', divisionCode: 'AIR', active: true })).toThrow()
    expect(() => checkTarget(campaign, { name: '옛 여신', divisionCode: 'FIN', active: false })).toThrow()
  })

  it('ComplianceCampaign.name·dueOn 형식', () => {
    expect(checkCampaignName(' 2027 상반기 ')).toBe('2027 상반기')
    expect(() => checkCampaignName('x'.repeat(61))).toThrow()
    expect(checkDueOn('2027-06-30')).toBe('2027-06-30')
    expect(() => checkDueOn('2027/06/30')).toThrow()
  })
})
