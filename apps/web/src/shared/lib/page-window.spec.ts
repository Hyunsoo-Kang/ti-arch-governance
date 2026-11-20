import { describe, expect, it } from 'vitest'
import { pageWindow } from './page-window'

describe('pageWindow', () => {
  it('7페이지 이하는 모두 보여 준다', () => {
    expect(pageWindow(3, 5)).toEqual([1, 2, 3, 4, 5])
  })
  it('가운데 페이지는 앞뒤 한 칸과 처음·끝만 보여 준다', () => {
    expect(pageWindow(10, 20)).toEqual([1, 'gap', 9, 10, 11, 'gap', 20])
  })
  it('처음과 끝 근처는 한쪽만 줄인다', () => {
    expect(pageWindow(2, 20)).toEqual([1, 2, 3, 4, 'gap', 20])
    expect(pageWindow(20, 20)).toEqual([1, 'gap', 17, 18, 19, 20])
  })
})
