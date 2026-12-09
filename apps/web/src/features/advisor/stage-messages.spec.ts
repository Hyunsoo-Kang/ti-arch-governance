import { describe, expect, it } from 'vitest'
import ko from '@/messages/ko.json'
import type { AdviceStage } from './advice-sections'

const STAGES = ['presales', 'rfp', 'proposal'] as const satisfies readonly AdviceStage[]

/** 화면이 `${stage}`로 찾는 문구 묶음. 빠지면 키 이름이 그대로 보인다 */
const STAGE_KEYED = [
  'advisor.new.copy',
  'advisor.new.submit',
  'advisor.request.title',
  'advisor.request.lead',
  'advisor.request.live.eyebrow',
  'advisor.request.live.title',
  'advisor.request.runningLead',
  'advisor.request.stepsDone',
  'advisor.preview.eyebrow',
  'advisor.preview.title',
  'advisor.preview.lead',
  'advisor.surface.eyebrow',
]

function at(path: string): Record<string, unknown> {
  return path
    .split('.')
    .reduce<Record<string, unknown>>((o, k) => (o[k] ?? {}) as Record<string, unknown>, ko)
}

describe('단계별 문구', () => {
  it.each(STAGE_KEYED)('%s는 모든 단계의 문구가 있다', (path) => {
    expect(STAGES.filter((s) => !(s in at(path)))).toEqual([])
  })
})

const KINDS = ['advice', 'draft_check', 'proposal'] as const

/** 화면이 요청 종류(`${kind}`)로 찾는 문구 묶음 */
const KIND_KEYED = ['projects.detail.aiKind', 'advisor.request.header.kind']

describe('요청 종류별 문구', () => {
  it.each(KIND_KEYED)('%s는 모든 종류의 문구가 있다', (path) => {
    expect(KINDS.filter((k) => !(k in at(path)))).toEqual([])
  })
})
