import assert from 'node:assert/strict'
import { test } from 'node:test'
import { daysBetween } from './index.js'

test('daysBetween은 달력 날짜끼리 뺀다', () => {
  assert.equal(daysBetween('2026-12-04', '2026-12-11'), 7)
  assert.equal(daysBetween('2026-12-04', '2026-12-04'), 0)
  assert.equal(daysBetween('2026-12-04', '2026-11-30'), -4)
  assert.equal(daysBetween('2026-02-28', '2026-03-01'), 1)
})
