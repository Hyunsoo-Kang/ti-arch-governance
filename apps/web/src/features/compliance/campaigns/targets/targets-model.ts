import type { Schemas } from '@tig/api-client'

type Target = Schemas['CampaignDto']['targets'][number]
type TargetOptions = Schemas['TargetOptionsDto']
export type Person = TargetOptions['people'][number]['architects'][number]

export interface TargetOption {
  division: string
  active: boolean
  defaultAssessorId: string | null
  defaultSelfCheckerId: string | null
  architects: Person[]
  delivery: Person[]
}

export interface Row {
  selected: boolean
  assessorId: string | null
  selfCheckerId: string | null
}

export interface Entry {
  id: string
  name: string
  division: string | null
}

export type SelectedRow = Row & { systemId: string }

export const PAGE_SIZE = 20

export const signature = (
  rows: { systemId: string; assessorId: string | null; selfCheckerId: string | null }[],
) =>
  JSON.stringify(
    [...rows]
      .sort((a, b) => a.systemId.localeCompare(b.systemId))
      .map((r) => [r.systemId, r.assessorId, r.selfCheckerId]),
  )

export function optionsBySystem(options: TargetOptions | undefined): Map<string, TargetOption> {
  const peopleOf = new Map((options?.people ?? []).map((p) => [p.division, p]))
  return new Map(
    (options?.systems ?? []).map((sys) => [
      sys.systemId,
      {
        division: sys.division,
        active: sys.active,
        defaultAssessorId: sys.defaultAssessorId,
        defaultSelfCheckerId: sys.defaultSelfCheckerId,
        architects: peopleOf.get(sys.division)?.architects ?? [],
        delivery: peopleOf.get(sys.division)?.delivery ?? [],
      },
    ]),
  )
}

/** 진행 중: 새로 고른 행과 아직 평가가 없는 대상 중 담당을 바꾼 행만 저장한다 */
export function pendingRows(isDraft: boolean, selected: SelectedRow[], targetOf: Map<string, Target>) {
  if (isDraft) return selected
  return selected.filter((r) => {
    const target = targetOf.get(r.systemId)
    if (!target) return true
    if (target.assessmentCode) return false
    return target.assessorId !== r.assessorId || target.selfCheckerId !== r.selfCheckerId
  })
}

export const targetInput = (rows: SelectedRow[]) =>
  rows.map((r) => ({ systemId: r.systemId, assessorId: r.assessorId ?? '', selfCheckerId: r.selfCheckerId }))
