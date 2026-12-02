import 'server-only'
import type { Schemas } from '@tig/api-client'
import { cache } from 'react'
import { serverApi } from '@/shared/lib/api/server'

/**
 * 홈 대시보드 데이터. 위젯마다 따로 흘려보내므로(Suspense) 한 API가 느리거나 실패해도 나머지는 뜬다.
 * 실패는 null로 돌려 위젯 안에 "불러오지 못함"을 보인다(셸 오류 화면으로 페이지 전체가 넘어가지 않게).
 * 같은 요청 안에서 여러 위젯이 같은 데이터를 쓰면 cache로 한 번만 부른다.
 */

/** 상단 부문 선택(?division=) — 할 일은 COMMON까지, 산출물 목록은 사업부문만 거른다 */
export type DivisionScope = 'COMMON' | 'FIN' | 'AIR' | 'LOG' | 'MOB' | null
type BusinessDivision = 'FIN' | 'AIR' | 'LOG' | 'MOB'

const business = (d: DivisionScope): { division?: BusinessDivision } =>
  d && d !== 'COMMON' ? { division: d } : {}

async function safe<T>(run: () => Promise<T>): Promise<T | null> {
  try {
    return await run()
  } catch {
    return null
  }
}

export const loadWorkItems = cache((division: DivisionScope) =>
  safe(async () => {
    const api = await serverApi()
    const { data } = await api.GET('/api/v1/inbox/work-items', {
      params: { query: { limit: 100, ...(division ? { divisionCode: division } : {}) } },
    })
    return data?.items ?? null
  }),
)

export const loadComplianceDashboard = cache((division: DivisionScope) =>
  safe(async () => {
    const api = await serverApi()
    const { data } = await api.GET('/api/v1/compliance/dashboard', {
      params: { query: division ? { division } : {} },
    })
    return data ?? null
  }),
)

/** 영역별 상태 → 건수. 목록 API를 limit=1로 불러 total만 쓴다 */
export type AreaCounts = Record<string, number>
export interface Health {
  PRN: AreaCounts
  BSL: AreaCounts
  ADR: AreaCounts
  REV: AreaCounts
}

export const PRN_STATUSES = ['draft', 'in_review', 'approved', 'rejected'] as const
export const ADR_STATUSES = ['proposal', 'draft', 'in_review', 'approved', 'superseded'] as const
export const REV_STATUSES = ['draft', 'in_review', 'approved', 'rejected'] as const
export const CMP_STAGES = ['draft', 'self_submitted', 'in_review', 'approved', 'rejected'] as const

export const loadHealth = cache((division: DivisionScope) =>
  safe(async (): Promise<Health> => {
    const api = await serverApi()
    const scope = business(division)
    const total = (r: { data?: { total: number } | undefined }) => r.data?.total ?? 0
    const count = async <S extends string>(
      statuses: readonly S[],
      fetch: (status: S) => Promise<{ data?: { total: number } | undefined }>,
    ): Promise<AreaCounts> =>
      Object.fromEntries(await Promise.all(statuses.map(async (s) => [s, total(await fetch(s))] as const)))
    const [PRN, BSL, ADR, REV] = await Promise.all([
      count(PRN_STATUSES, (status) =>
        api.GET('/api/v1/principles', { params: { query: { status, limit: 1, ...scope } } }),
      ),
      count(PRN_STATUSES, (status) =>
        api.GET('/api/v1/baselines', { params: { query: { status, limit: 1, ...scope } } }),
      ),
      count(ADR_STATUSES, (status) =>
        api.GET('/api/v1/adrs', { params: { query: { status, limit: 1, ...scope } } }),
      ),
      count(REV_STATUSES, (status) =>
        api.GET('/api/v1/reviews', {
          params: { query: { status, limit: 1, ...(division ? { division } : {}) } },
        }),
      ),
    ])
    return { PRN, BSL, ADR, REV }
  }),
)

export const loadOpenFindingReviews = cache((division: DivisionScope) =>
  safe(async () => {
    const api = await serverApi()
    const { data } = await api.GET('/api/v1/reviews', {
      params: { query: { openFindings: true, limit: 1, ...(division ? { division } : {}) } },
    })
    return data ? data.total : null
  }),
)

export type RadarEntry = Schemas['RadarEntryDto'] & { category: string }

/** 기술 기준표에서 퇴출 기한이 있는 기술(퇴출 예정·금지 등 모든 칸) */
export const loadSunsets = cache((division: DivisionScope) =>
  safe(async () => {
    const api = await serverApi()
    const { data } = await api.GET('/api/v1/baselines/radar', { params: { query: business(division) } })
    if (!data) return null
    const seen = new Set<string>()
    const list: RadarEntry[] = []
    for (const { category, cells } of data.categories) {
      for (const entry of Object.values(cells).flat()) {
        const key = `${entry.technology.id}:${entry.versionLabel}`
        if (!entry.sunsetOn || seen.has(key)) continue
        seen.add(key)
        list.push({ ...entry, category: category.label })
      }
    }
    return list
  }),
)

export interface DecisionEvent {
  at: string
  kind: 'approved' | 'superseded' | 'deprecated'
  code: string
  title: string
  decision: string | null
}

/**
 * 결정 기록: 승인·대체·폐기 ADR을 최근 바뀐 순으로(전사 결정 타임라인 API는 시스템·기술 하나를 골라야 해서
 * 목록 API 세 번으로 대신한다). 승인은 추이를 그리도록 넉넉히 100건까지.
 */
export const loadDecisionLog = cache((division: DivisionScope) =>
  safe(async () => {
    const api = await serverApi()
    const scope = business(division)
    const kinds = ['approved', 'superseded', 'deprecated'] as const
    const pages = await Promise.all(
      kinds.map((status) =>
        api.GET('/api/v1/adrs', {
          params: {
            query: {
              status,
              limit: status === 'approved' ? 100 : 10,
              ...(status === 'approved' ? {} : { includeRetired: true }),
              ...scope,
            },
          },
        }),
      ),
    )
    if (pages.every((p) => !p.data)) return null
    return pages
      .flatMap((p, i) =>
        (p.data?.items ?? []).map((adr): DecisionEvent => ({
          at: adr.updatedAt,
          kind: kinds[i] ?? 'approved',
          code: adr.code,
          title: adr.title,
          decision: adr.decision,
        })),
      )
      .sort((a, b) => b.at.localeCompare(a.at))
  }),
)

/** 관리자 운영 지표: 역할 미지정·비활성 사용자, since(오늘 KST 자정, ISO) 이후 감사 이벤트 */
export const loadOps = cache((canUsers: boolean, canAudit: boolean, since: string) =>
  safe(async () => {
    const api = await serverApi()
    const [unassigned, inactive, audit] = await Promise.all([
      canUsers ? api.GET('/api/v1/users', { params: { query: { unassigned: true, limit: 1 } } }) : null,
      canUsers ? api.GET('/api/v1/users', { params: { query: { status: 'inactive', limit: 1 } } }) : null,
      canAudit ? api.GET('/api/v1/audit', { params: { query: { from: since, limit: 1 } } }) : null,
    ])
    return {
      unassigned: unassigned?.data?.total ?? null,
      inactive: inactive?.data?.total ?? null,
      audit: audit?.data?.total ?? null,
    }
  }),
)
