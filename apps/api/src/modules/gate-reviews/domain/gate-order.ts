/**
 * 앞 게이트 판정(FR-008, research R13): 같은 회차에서 이 게이트보다 앞 순서이고, 사용 중이며, 건너뛸 수 없는 게이트 중
 * 통과·조건부 통과되지 않은 게이트. 판정은 결재 요청 시점의 순서로 한다.
 */
export interface GateOrderRow {
  id: string
  name: string
  sortOrder: number
  skippable: boolean
  active: boolean
}

export function pendingPreviousGates(
  gates: readonly GateOrderRow[],
  gateId: string,
  passedGateIds: ReadonlySet<string>,
): GateOrderRow[] {
  const me = gates.find((g) => g.id === gateId)
  if (!me) return []
  return gates
    .filter((g) => g.sortOrder < me.sortOrder && g.active && !g.skippable && !passedGateIds.has(g.id))
    .sort((a, b) => a.sortOrder - b.sortOrder)
}
