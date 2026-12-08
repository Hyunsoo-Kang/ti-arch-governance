import type { Schemas } from '@tig/api-client'
import type { ProjectPhase } from '../project-filters'
import { PROJECT_CODE_PATTERN } from '../project-limits'
import type { ProjectFields } from '../queries'

type DivisionCode = Schemas['DivisionCode']
export type MemberRef = { id: string; name: string } | null

export interface ProjectDraft {
  division: DivisionCode | undefined
  /** 053 고객사. 부문을 바꾸면 비운다 */
  client: MemberRef
  code: string
  name: string
  description: string
  startsOn: string
  endsOn: string
  systems: { id: string; name: string }[]
  phase: ProjectPhase
  lead: MemberRef
  pm: MemberRef
  plan: Record<string, string>
}

export interface DraftErrors {
  division?: 'required'
  code?: 'codeRule'
  name?: 'required'
  endsOn?: 'period'
}

export function draftFrom(
  project: Schemas['ProjectDto'] | undefined,
  divisions: { code: DivisionCode }[],
): ProjectDraft {
  return {
    division: project?.division ?? (divisions.length === 1 ? divisions[0]?.code : undefined),
    client: project?.client ?? null,
    code: project?.code ?? '',
    name: project?.name ?? '',
    description: project?.description ?? '',
    startsOn: project?.startsOn ?? '',
    endsOn: project?.endsOn ?? '',
    systems: project?.systems.map((s) => ({ id: s.id, name: s.name })) ?? [],
    phase: project?.phase ?? 'planning',
    lead: project?.leadArchitect ?? null,
    pm: project?.pm ?? null,
    plan: Object.fromEntries((project?.gatePlan ?? []).map((g) => [g.gateId, g.dueOn])),
  }
}

const normalizedCode = (code: string) => code.trim().toUpperCase()

export function draftErrors(d: ProjectDraft): DraftErrors {
  return {
    ...(d.division ? {} : { division: 'required' }),
    ...(PROJECT_CODE_PATTERN.test(normalizedCode(d.code)) ? {} : { code: 'codeRule' }),
    ...(d.name.trim() ? {} : { name: 'required' }),
    ...(d.startsOn && d.endsOn && d.endsOn < d.startsOn ? { endsOn: 'period' } : {}),
  }
}

export function draftFields(d: ProjectDraft): ProjectFields {
  return {
    clientId: d.client?.id ?? null,
    code: normalizedCode(d.code),
    name: d.name.trim(),
    description: d.description.trim() || null,
    startsOn: d.startsOn || null,
    endsOn: d.endsOn || null,
    systemIds: d.systems.map((s) => s.id),
    phase: d.phase,
    leadArchitectId: d.lead?.id ?? null,
    pmId: d.pm?.id ?? null,
    gatePlan: Object.entries(d.plan)
      .filter(([, dueOn]) => dueOn)
      .map(([gateId, dueOn]) => ({ gateId, dueOn })),
  }
}
