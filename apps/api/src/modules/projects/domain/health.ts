import { daysBetween } from './dates.js'

export const HEALTH_LEVELS = ['risk', 'watch', 'ok'] as const
export type HealthLevel = (typeof HEALTH_LEVELS)[number]

/** 건강 신호 종류(spec FR-005). 화면은 키로 이유 문구를 고른다 */
export const SIGNAL_KEYS = [
  'gate_overdue',
  'prohibited_tech',
  'sunset_passed',
  'action_overdue',
  'noncompliant_assessment',
  'gate_due_soon',
  'sunset_soon',
  'adr_needs_review',
  'finding_overdue',
  'exception_expiring',
  'noncompliant_items',
  'period_overrun',
] as const
export type SignalKey = (typeof SIGNAL_KEYS)[number]

export interface HealthSignal {
  key: SignalKey
  level: Exclude<HealthLevel, 'ok'>
  count: number
  /** 근거 항목(게이트 이름·ADR 코드·기술 이름·평가 코드 등) */
  refs: string[]
}

export interface HealthInput {
  today: string
  active: boolean
  endsOn: string | null
  gates: { name: string; state: string; dueOn: string | null }[]
  technologies: { name: string; level: string | null; sunsetOn: string | null }[]
  adrs: { code: string; needsReview: boolean; current: boolean }[]
  assessments: { code: string; grade: string | null; noncompliantItems: number }[]
  actions: { ref: string; open: boolean; dueOn: string }[]
  findings: { ref: string; open: boolean; dueOn: string | null }[]
  exceptions: { ref: string; expiresOn: string | null; expired: boolean }[]
}

/** 기한 임박 판단 창(일) */
export const SOON = { gate: 14, sunset: 90, exception: 30 } as const

const RISK_KEYS: readonly SignalKey[] = [
  'gate_overdue',
  'prohibited_tech',
  'sunset_passed',
  'action_overdue',
  'noncompliant_assessment',
]

/**
 * 프로젝트 건강(spec FR-005): 점수 없이 이유 묶음으로 낸다. 위험 신호가 하나라도 있으면 위험, 주의만 있으면 주의.
 * 입력은 사용자가 볼 수 있는 자료만이다(열람 규칙은 호출하는 쪽이 적용).
 */
export function computeHealth(input: HealthInput): { level: HealthLevel; signals: HealthSignal[] } {
  const { today } = input
  const within = (date: string, days: number) => {
    const left = daysBetween(today, date)
    return left >= 0 && left <= days
  }
  const passed = (date: string) => date < today
  const found: Partial<Record<SignalKey, string[]>> = {}
  const add = (key: SignalKey, ref: string) => {
    const refs = (found[key] ??= [])
    if (!refs.includes(ref)) refs.push(ref)
  }

  if (input.active) {
    for (const g of input.gates) {
      if (g.state === 'passed' || !g.dueOn) continue
      if (passed(g.dueOn)) add('gate_overdue', g.name)
      else if (within(g.dueOn, SOON.gate)) add('gate_due_soon', g.name)
    }
    if (input.endsOn && passed(input.endsOn)) add('period_overrun', input.endsOn)
  }
  for (const t of input.technologies) {
    if (t.level === 'prohibited') add('prohibited_tech', t.name)
    if (t.level === 'sunset' && t.sunsetOn) {
      if (passed(t.sunsetOn)) add('sunset_passed', t.name)
      else if (within(t.sunsetOn, SOON.sunset)) add('sunset_soon', t.name)
    }
  }
  for (const a of input.adrs) if (a.current && a.needsReview) add('adr_needs_review', a.code)
  for (const a of input.assessments) {
    if (a.grade === 'noncompliant') add('noncompliant_assessment', a.code)
    else if (a.noncompliantItems > 0) add('noncompliant_items', a.code)
  }
  for (const a of input.actions) if (a.open && passed(a.dueOn)) add('action_overdue', a.ref)
  for (const f of input.findings) if (f.open && f.dueOn && passed(f.dueOn)) add('finding_overdue', f.ref)
  for (const e of input.exceptions)
    if (!e.expired && e.expiresOn && within(e.expiresOn, SOON.exception)) add('exception_expiring', e.ref)

  const signals = SIGNAL_KEYS.flatMap((key): HealthSignal[] => {
    const refs = found[key]
    return refs ? [{ key, level: RISK_KEYS.includes(key) ? 'risk' : 'watch', count: refs.length, refs }] : []
  })
  const level: HealthLevel = signals.some((s) => s.level === 'risk')
    ? 'risk'
    : signals.length > 0
      ? 'watch'
      : 'ok'
  return { level, signals }
}

export const HEALTH_ORDER: Record<HealthLevel, number> = { risk: 0, watch: 1, ok: 2 }
