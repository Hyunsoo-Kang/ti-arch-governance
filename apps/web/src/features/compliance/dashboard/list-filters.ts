import { GRADES, STAGES } from './grade-marks'

/**
 * 평가 목록 필터(FR-040·FR-043: 필터는 주소에 남고, 현황판 숫자는 걸러진 목록 주소로 간다).
 * 서버 페이지와 클라이언트 목록이 함께 쓰므로 'use client'가 아닌 파일에 둔다.
 */
export const LIST_STAGES = ['all', ...STAGES] as const
export const LIST_GRADES = ['all', ...GRADES] as const

export interface AssessmentFilters {
  /** 'all' | 'adhoc' | 회차 id */
  campaignId: string
  /** 'all' | 부문 코드 */
  division: string
  systemId: string | null
  stage: (typeof LIST_STAGES)[number]
  grade: (typeof LIST_GRADES)[number]
  needsReview: boolean
  openActions: boolean
  overdue: boolean
  /** 열린 조치 중 기한 지난 것이 있는 평가 */
  overdueActions: boolean
  /** 평가 생성일 범위(YYYY-MM-DD, 수시 평가 기간) */
  from: string
  to: string
  groundCode: string | null
  groundItemNo: number | null
  q: string
  page: number
}

export const EMPTY_FILTERS: AssessmentFilters = {
  campaignId: 'all',
  division: 'all',
  systemId: null,
  stage: 'all',
  grade: 'all',
  needsReview: false,
  openActions: false,
  overdue: false,
  overdueActions: false,
  from: '',
  to: '',
  groundCode: null,
  groundItemNo: null,
  q: '',
  page: 1,
}

const pick = <T extends readonly string[]>(values: T, raw: unknown, fallback: T[number]): T[number] =>
  typeof raw === 'string' && (values as readonly string[]).includes(raw) ? raw : fallback

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const GROUND = /^(PRN|BSL)-\d{4,}$/
const DAY = /^\d{4}-\d{2}-\d{2}$/

export function filtersFrom(query: Record<string, string | string[] | undefined>): AssessmentFilters {
  const one = (key: string) => {
    const v = query[key]
    return Array.isArray(v) ? v[0] : v
  }
  const page = Number(one('page'))
  const campaign = one('campaignId')
  const system = one('systemId')
  const ground = one('groundCode')
  const itemNo = Number(one('groundItemNo'))
  return {
    campaignId: campaign === 'adhoc' || (campaign && UUID.test(campaign)) ? campaign : 'all',
    division: one('division') || 'all',
    systemId: system && UUID.test(system) ? system : null,
    stage: pick(LIST_STAGES, one('stage'), 'all'),
    grade: pick(LIST_GRADES, one('grade'), 'all'),
    needsReview: one('needsReview') === 'true',
    openActions: one('openActions') === 'true',
    overdue: one('overdue') === 'true',
    overdueActions: one('overdueActions') === 'true',
    from: DAY.test(one('from') ?? '') ? (one('from') ?? '') : '',
    to: DAY.test(one('to') ?? '') ? (one('to') ?? '') : '',
    groundCode: ground && GROUND.test(ground) ? ground : null,
    groundItemNo: ground && Number.isInteger(itemNo) && itemNo > 0 ? itemNo : null,
    q: one('q') ?? '',
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

/** 목록 주소. 현황판·시스템 화면·역조회 패널이 숫자 링크로 쓴다 */
export function listHref(patch: Partial<AssessmentFilters>): string {
  const f = { ...EMPTY_FILTERS, ...patch }
  const params = new URLSearchParams()
  if (f.campaignId !== 'all') params.set('campaignId', f.campaignId)
  if (f.division !== 'all') params.set('division', f.division)
  if (f.systemId) params.set('systemId', f.systemId)
  if (f.stage !== 'all') params.set('stage', f.stage)
  if (f.grade !== 'all') params.set('grade', f.grade)
  if (f.needsReview) params.set('needsReview', 'true')
  if (f.openActions) params.set('openActions', 'true')
  if (f.overdue) params.set('overdue', 'true')
  if (f.overdueActions) params.set('overdueActions', 'true')
  if (f.from) params.set('from', f.from)
  if (f.to) params.set('to', f.to)
  if (f.groundCode) {
    params.set('groundCode', f.groundCode)
    if (f.groundItemNo !== null) params.set('groundItemNo', String(f.groundItemNo))
  }
  if (f.q) params.set('q', f.q)
  if (f.page > 1) params.set('page', String(f.page))
  const query = params.toString()
  return query ? `/compliance/assessments?${query}` : '/compliance/assessments'
}

/** 목록 API 쿼리 */
export function apiQuery(f: AssessmentFilters) {
  return {
    ...(f.campaignId !== 'all' ? { campaignId: f.campaignId } : {}),
    ...(f.division !== 'all' ? { division: f.division } : {}),
    ...(f.systemId ? { systemId: f.systemId } : {}),
    ...(f.stage !== 'all' ? { stage: f.stage } : {}),
    ...(f.grade !== 'all' ? { grade: f.grade } : {}),
    ...(f.needsReview ? { needsReview: true } : {}),
    ...(f.openActions ? { openActions: true } : {}),
    ...(f.overdue ? { overdue: true } : {}),
    ...(f.overdueActions ? { overdueActions: true } : {}),
    ...(f.from ? { from: f.from } : {}),
    ...(f.to ? { to: f.to } : {}),
    ...(f.groundCode ? { groundCode: f.groundCode } : {}),
    ...(f.groundCode && f.groundItemNo !== null ? { groundItemNo: f.groundItemNo } : {}),
    ...(f.q ? { q: f.q } : {}),
  }
}
