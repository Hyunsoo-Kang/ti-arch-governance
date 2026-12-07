import { type Section, type Stage, STAGE_SECTIONS } from '../advice.js'
import { type ComponentName, SECTION_TITLES, SUMMARY_TITLES } from './catalog.js'
import type { Component, SurfaceDataIndex } from './component.js'
import { claimFits } from './sanitize.js'

const LIST: Record<Section, ComponentName> = {
  principles: 'ClaimList',
  technologies: 'TechVerdictTable',
  decisions: 'DecisionList',
  similar: 'SimilarList',
  risks: 'RiskTable',
  current: 'ClaimList',
  directions: 'ClaimList',
  questions: 'ClaimList',
  assumptions: 'ClaimList',
  gaps: 'ClaimList',
}

/**
 * 기본 배치(FR-007): 007 결과 화면 순서(요약·확인률 → 원칙 → 기술 판정 → 참고 결정 → 유사 → 리스크)를 같은 카탈로그로.
 * AI 배치가 꺼졌거나 실패했거나 009 전 권고일 때 쓴다. 저장하지 않고 매번 만든다. 구역 순서는 단계(047)를 따른다.
 */
export function defaultLayout(data: SurfaceDataIndex, stage: Stage = 'rfp'): Component[] {
  const root: Component = { id: 'root', component: 'Column', gap: 'lg', children: ['s_summary'] }
  const out: Component[] = [
    root,
    {
      id: 's_summary',
      component: 'Section',
      title: SUMMARY_TITLES[stage],
      emphasis: 'primary',
      child: 'summary_col',
    },
    {
      id: 'summary_col',
      component: 'Column',
      gap: 'md',
      children: ['summary_row', ...(data.scopeNote ? ['scope_note'] : [])],
    },
    { id: 'summary_row', component: 'Row', gap: 'md', wrap: true, children: ['summary', 'dial'] },
    { id: 'summary', component: 'Summary', text: { '@path': '/summary' } },
    { id: 'dial', component: 'VerifiedDial', stats: { '@path': '/stats' } },
  ]
  if (data.scopeNote) out.push({ id: 'scope_note', component: 'ScopeNote', text: { '@path': '/scopeNote' } })
  for (const section of STAGE_SECTIONS[stage]) {
    const keys = data.sections[section]
    if (keys.length === 0) continue
    const list = `l_${section}`
    root.children?.push(`s_${section}`)
    const alternatives =
      section === 'technologies' ? keys.filter((k) => claimFits(data, 'AlternativesCompare', k)) : []
    const child = alternatives.length > 0 ? `c_${section}` : list
    out.push({ id: `s_${section}`, component: 'Section', title: SECTION_TITLES[section], child })
    if (alternatives.length > 0)
      out.push(
        { id: child, component: 'Column', gap: 'md', children: [list, 'l_alternatives'] },
        { id: 'l_alternatives', component: 'AlternativesCompare', claims: alternatives },
      )
    out.push({
      id: list,
      component: LIST[section],
      claims: keys,
      ...(section === 'risks' ? { showQuestions: true } : {}),
      ...(section === 'directions' ? { variant: 'cards' as const } : {}),
    })
  }
  return out
}
