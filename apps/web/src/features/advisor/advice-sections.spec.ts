import { describe, expect, it } from 'vitest'
import { ALL_SECTIONS, coverageSegments, STAGE_SECTIONS, visibleSections } from './advice-sections'

const empty = () =>
  Object.fromEntries(ALL_SECTIONS.map((s) => [s, [] as unknown[]])) as Record<
    (typeof ALL_SECTIONS)[number],
    unknown[]
  >

describe('visibleSections', () => {
  it('단계 순서를 따르고 빈 구역은 뺀다', () => {
    const sections = { ...empty(), risks: [1], current: [1], gaps: [1], principles: [] }
    expect(visibleSections(sections, 'rfp')).toEqual(['current', 'risks', 'gaps'])
  })

  it('사전영업은 물어볼 질문·제안 방향을 앞에, RFP는 기술 판정을 앞에 둔다', () => {
    const sections = { ...empty(), technologies: [1], directions: [1], questions: [1] }
    expect(visibleSections(sections, 'presales')).toEqual(['questions', 'directions', 'technologies'])
    expect(visibleSections(sections, 'rfp')).toEqual(['technologies', 'questions'])
  })

  it('모든 단계 구역이 ALL_SECTIONS 안에 있다', () => {
    for (const list of Object.values(STAGE_SECTIONS)) for (const s of list) expect(ALL_SECTIONS).toContain(s)
  })
})

describe('coverageSegments', () => {
  it('0개 등급을 빼고 비율과 시작 위치를 쌓는다', () => {
    const segments = coverageSegments({ internal: 1, standard: 0, reference: 1, material: 0, general: 2 })
    expect(segments.map((s) => s.tier)).toEqual(['internal', 'reference', 'general'])
    expect(segments.map((s) => s.share)).toEqual([25, 25, 50])
    expect(segments.map((s) => s.offset)).toEqual([0, 25, 50])
  })

  it('주장이 없으면 빈 막대', () => {
    expect(coverageSegments({ internal: 0, standard: 0, reference: 0, material: 0, general: 0 })).toEqual([])
  })
})
