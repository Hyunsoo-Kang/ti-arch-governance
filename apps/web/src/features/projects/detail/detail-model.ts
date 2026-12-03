import { STATUS_ICON, type VersionStatus } from '@/shared/ui/status-badge'
import { PROJECT_PHASES, type ProjectPhase } from '../project-filters'

export type StepState = 'done' | 'current' | 'next'

export const isVersionStatus = (s: string): s is VersionStatus => Object.hasOwn(STATUS_ICON, s)

export const stepState = (i: number, at: number): StepState =>
  i < at ? 'done' : i === at ? 'current' : 'next'

export const phaseIndex = (phase: ProjectPhase) => PROJECT_PHASES.indexOf(phase)

/** 연결선은 양 끝 7%씩 비운 86% 폭 안에서 자란다 */
export const phaseLinePct = (at: number) => (at / (PROJECT_PHASES.length - 1)) * 86

export const sharePct = (count: number, total: number) => (count / total) * 100

export const formatPermille = (rate: number) => `${(rate / 10).toFixed(1)}%`
