export interface HubAdr {
  projectId: string
  code: string
  title: string
  area: string | null
  /** 보이는 최신 버전 상태, 대체된 현행 결정은 superseded */
  status: string
  needsReview: boolean
  /** 폐기·대체되지 않은 결정 */
  current: boolean
  approvedAt: string | null
  createdAt: string
  updatedAt: string
  technologyIds: string[]
}

export interface HubFinding {
  ref: string
  title: string | null
  severity: string
  status: string
  open: boolean
  dueOn: string | null
}

export interface HubReview {
  projectId: string
  code: string
  title: string
  gateId: string
  system: { id: string; name: string }
  status: string
  approved: boolean
  result: 'pass' | 'conditional' | null
  resultAt: string | null
  createdAt: string
  progressOnly: boolean
  findings: HubFinding[]
}

export interface HubAction {
  ref: string
  no: number
  title: string | null
  status: string
  open: boolean
  dueOn: string
  createdAt: string
}

export interface HubException {
  ref: string
  itemKey: string
  kind: 'adr' | 'own'
  adrCode: string | null
  expiresOn: string | null
  expired: boolean
}

export interface HubAssessment {
  code: string
  title: string
  systemId: string
  system: { id: string; name: string }
  status: string
  grade: 'compliant' | 'partial' | 'noncompliant' | null
  rate: number | null
  noncompliantItems: number
  approvedAt: string | null
  createdAt: string
  updatedAt: string
  progressOnly: boolean
  actions: HubAction[]
  exceptions: HubException[]
}

export interface HubAiRequest {
  projectId: string
  id: string
  kind: 'advice' | 'draft_check' | 'proposal'
  status: string
  summary: string
  createdAt: string
}

export interface HubTechnology {
  id: string
  name: string
  level: string | null
  citation: string | null
  sunsetOn: string | null
  adrs: string[]
}

export interface HubGate {
  id: string
  name: string
  sortOrder: number
  skippable: boolean
}

export interface HubData {
  gates: HubGate[]
  adrs: HubAdr[]
  reviews: HubReview[]
  assessments: HubAssessment[]
  aiRequests: HubAiRequest[]
  /** 프로젝트 id → 기술 적합성 */
  technologies: Map<string, HubTechnology[]>
}
