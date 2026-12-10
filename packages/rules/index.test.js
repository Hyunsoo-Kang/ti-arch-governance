import assert from 'node:assert/strict'
import { test } from 'node:test'
import { daysBetween, isAdrGroundShape, isEvidenceUrl } from './index.js'

test('daysBetween은 달력 날짜끼리 뺀다', () => {
  assert.equal(daysBetween('2026-12-04', '2026-12-11'), 7)
  assert.equal(daysBetween('2026-12-04', '2026-12-04'), 0)
  assert.equal(daysBetween('2026-12-04', '2026-11-30'), -4)
  assert.equal(daysBetween('2026-02-28', '2026-03-01'), 1)
})

test('webLinks는 산출물 종류별 화면으로 간다', async () => {
  const { webLinks } = await import('./index.js')
  assert.equal(webLinks.artifact('PRN', 'PRN-TA-0001'), '/principles/PRN-TA-0001')
  assert.equal(webLinks.artifact('CMP', 'CMP-0001'), '/compliance/CMP-0001')
  assert.equal(webLinks.action('CMP-0001', 2), '/compliance/CMP-0001?action=2')
})

test('isAdrGroundShape: 원칙은 버전만, 기준선은 항목까지', () => {
  assert.equal(isAdrGroundShape('PRN-TA-0001', false), true)
  assert.equal(isAdrGroundShape('PRN-TA-0001', true), false)
  assert.equal(isAdrGroundShape('BSL-TA-0001', true), true)
  assert.equal(isAdrGroundShape('BSL-TA-0001', false), false)
  assert.equal(isAdrGroundShape('ADR-0001', false), false)
})

test('isEvidenceUrl: http(s) 주소만, 공백 없이', () => {
  assert.equal(isEvidenceUrl('https://wiki.example.com/a'), true)
  assert.equal(isEvidenceUrl('http://x'), true)
  assert.equal(isEvidenceUrl('ftp://x'), false)
  assert.equal(isEvidenceUrl('https://a b'), false)
})

test('addMonths는 월말을 그 달 마지막 날로 맞춘다', async () => {
  const { addMonths } = await import('./index.js')
  assert.equal(addMonths('2027-01-31', 1), '2027-02-28')
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29')
  assert.equal(addMonths('2026-11-15', 12), '2027-11-15')
})

test('judgmentDiffers: 자가 점검과 기대 판정이 다를 때만', async () => {
  const { judgmentDiffers } = await import('./index.js')
  assert.equal(judgmentDiffers('met', 'compliant'), false)
  assert.equal(judgmentDiffers('unmet', 'exception'), false)
  assert.equal(judgmentDiffers('met', 'noncompliant'), true)
  assert.equal(judgmentDiffers('na', 'compliant'), true)
  assert.equal(judgmentDiffers(null, 'na'), false)
})

test('isRequirementPrinciple: 고객사 범위이고 이름이 [번호]로 시작할 때만', async () => {
  const { isRequirementPrinciple } = await import('./index.js')
  assert.equal(isRequirementPrinciple('[REQ-INF-001] 일정 내 전환', 'clients'), true)
  assert.equal(isRequirementPrinciple('  [A] x', 'clients'), true)
  assert.equal(isRequirementPrinciple('[REQ-INF-001] 일정 내 전환', 'divisions'), false)
  assert.equal(isRequirementPrinciple('일정 내 전환 [REQ-1]', 'clients'), false)
  assert.equal(isRequirementPrinciple('[] 빈 번호', 'clients'), false)
})
