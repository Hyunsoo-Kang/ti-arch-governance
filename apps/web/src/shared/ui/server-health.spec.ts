import { describe, expect, it } from 'vitest'
import { healthOf } from './server-health'

describe('오류 화면의 API 상태 판단', () => {
  it('응답이 없으면 API가 꺼진 것', () => {
    expect(healthOf(null)).toBe('api-down')
  })
  it('200이면 API·DB 정상', () => {
    expect(healthOf({ ok: true, body: { status: 'ok', database: 'up' } })).toBe('up')
  })
  it('503에 database down이면 DB 문제', () => {
    expect(healthOf({ ok: false, body: { status: 'error', database: 'down' } })).toBe('db-down')
  })
  it('API가 아닌 곳의 5xx(프록시가 API에 닿지 못함)면 API가 꺼진 것', () => {
    expect(healthOf({ ok: false, body: null })).toBe('api-down')
  })
})
