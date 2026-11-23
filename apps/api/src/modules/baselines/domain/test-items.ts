import type { BaselineItem } from './baseline-body.js'

export const CAT = '00000000-0000-4000-8000-0000000000c1'
export const PG = '00000000-0000-4000-8000-000000000001'
export const ORACLE = '00000000-0000-4000-8000-000000000002'
export const JAVA = '00000000-0000-4000-8000-000000000003'

/** 단위 테스트용 항목 */
export function item(no: number, technologyId: string, overrides: Partial<BaselineItem> = {}): BaselineItem {
  return {
    no,
    technologyId,
    categoryId: CAT,
    minVersion: null,
    maxVersion: null,
    level: 'standard',
    sunsetOn: null,
    description: '',
    replacementNo: null,
    specs: [],
    ...overrides,
  }
}
