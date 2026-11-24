import type { ChecklistItem, Stage } from '../domain/templates.js'

export const GATE_REPOSITORY = Symbol('GATE_REPOSITORY')

export interface GateRow {
  id: string
  name: string
  description: string | null
  sortOrder: number
  skippable: boolean
  active: boolean
  nextItemNo: number
}

export interface ChecklistVersionRow {
  id: string
  gateId: string
  versionNo: number
  items: ChecklistItem[]
  createdBy: string
  createdAt: Date
}

export interface ApprovalLineVersionRow {
  id: string
  gateId: string
  versionNo: number
  stages: Stage[]
  createdBy: string
  createdAt: Date
}

export interface GateRepository {
  gates(): Promise<GateRow[]>
  gate(id: string): Promise<GateRow | null>
  nameTaken(name: string, exceptId?: string): Promise<boolean>
  createGate(input: { name: string; description: string | null; skippable: boolean }): Promise<GateRow>
  updateGate(
    id: string,
    patch: Partial<Pick<GateRow, 'name' | 'description' | 'skippable' | 'active' | 'nextItemNo'>>,
  ): Promise<GateRow>
  reorder(ids: readonly string[]): Promise<void>
  latestChecklist(gateId: string): Promise<ChecklistVersionRow | null>
  checklist(id: string): Promise<ChecklistVersionRow | null>
  checklistByNo(gateId: string, versionNo: number): Promise<ChecklistVersionRow | null>
  publishChecklist(
    gateId: string,
    items: readonly ChecklistItem[],
    createdBy: string,
  ): Promise<ChecklistVersionRow>
  latestLine(gateId: string): Promise<ApprovalLineVersionRow | null>
  line(id: string): Promise<ApprovalLineVersionRow | null>
  lineByNo(gateId: string, versionNo: number): Promise<ApprovalLineVersionRow | null>
  publishLine(gateId: string, stages: readonly Stage[], createdBy: string): Promise<ApprovalLineVersionRow>
  /** 모든 게이트의 최신 체크리스트(근거 변경 감지용) */
  latestChecklists(): Promise<ChecklistVersionRow[]>
}
