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

  it('프로젝트 키를 만들기 링크에 싣는다', () => {
    expect(routes.adrs.list({ project: 'FIN/NGB', includeRetired: true })).toBe(
      '/adrs?project=FIN%2FNGB&includeRetired=true',
    )
    expect(routes.adrs.create({ project: 'FIN/NGB' })).toBe('/adrs/new?project=FIN%2FNGB')
    expect(routes.adrs.create()).toBe('/adrs/new')
    expect(routes.reviews.create({ id: 's1', name: '정산' }, 'FIN/NGB')).toBe(
      `/reviews/new?project=FIN%2FNGB&systemId=s1&systemName=${encodeURIComponent('정산')}`,
    )
    expect(routes.reviews.create(undefined, 'FIN/NGB')).toBe('/reviews/new?project=FIN%2FNGB')
    expect(routes.reviews.create({ id: 's1', name: 'A' })).toBe('/reviews/new?systemId=s1&systemName=A')
    expect(routes.reviews.create()).toBe('/reviews/new')
    expect(routes.advisor.create('FIN/NGB')).toBe('/advisor/new?project=FIN%2FNGB')
    expect(routes.advisor.create()).toBe('/advisor/new')
  })

  it('원칙 편집·비교·인쇄·카탈로그 주소', () => {
    expect(routes.principles.edit('PRN-1')).toBe('/principles/PRN-1/edit')
    expect(routes.principles.edit('PRN-1', 2)).toBe('/principles/PRN-1/edit?v=2')
    expect(routes.principles.compare('PRN-1')).toBe('/principles/PRN-1/compare')
    expect(routes.principles.compare('PRN-1', { a: 1, b: 3 })).toBe('/principles/PRN-1/compare?a=1&b=3')
    expect(routes.principles.print('PRN-1')).toBe('/principles/PRN-1/print')
    expect(routes.principles.list({ area: 'AA', page: undefined })).toBe('/principles?area=AA')
    expect(routes.principles.catalog({ division: 'FIN', p: 'PRN-1' })).toBe(
      '/principles/catalog?division=FIN&p=PRN-1',
    )
    expect(routes.principles.catalogPrint()).toBe('/principles/catalog/print')
    expect(routes.principles.catalogPrint('FIN')).toBe('/principles/catalog/print?division=FIN')
  })
})
