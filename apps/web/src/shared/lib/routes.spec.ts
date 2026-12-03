import { describe, expect, it } from 'vitest'
import { routes, withQuery } from './routes'

describe('withQuery', () => {
  it('빈 값은 빼고 나머지만 붙인다', () => {
    expect(withQuery('/adrs', { q: '', page: 2, area: undefined, retired: null })).toBe('/adrs?page=2')
  })

  it('붙일 값이 없으면 경로만 돌려준다', () => {
    expect(withQuery('/adrs')).toBe('/adrs')
  })
})

describe('routes', () => {
  it('버전이 있으면 ?v=를 붙인다', () => {
    expect(routes.adrs.detail('ADR-1', 3)).toBe('/adrs/ADR-1?v=3')
    expect(routes.adrs.detail('ADR-1')).toBe('/adrs/ADR-1')
  })

  it('이름은 주소에서 읽을 수 있게 인코딩한다', () => {
    const href = routes.adrs.byTechnology({ id: 't1', name: 'Spring Boot & Co' })
    expect(new URL(href, 'http://x').searchParams.get('technologyName')).toBe('Spring Boot & Co')
  })
})
