import { webLinks } from '@tig/rules'

type Query = Record<string, string | number | boolean | null | undefined>

export function withQuery(path: string, query: Query = {}): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `${path}?${text}` : path
}

const versioned = (path: string, versionNo?: number | string | null) =>
  versionNo === undefined || versionNo === null ? path : `${path}?v=${versionNo}`

const compare = (path: string, query: Query = {}) => withQuery(`${path}/compare`, query)

type Named = { id: string; name: string }

export const routes = {
  home: () => '/',
  login: (next?: string) => (next ? `/login?next=${next}` : '/login'),
  signup: () => '/signup',

  principles: {
    list: (query?: Query) => withQuery('/principles', query),
    create: (title?: string) => withQuery('/principles/new', { title }),
    catalog: (query?: Query) => withQuery('/principles/catalog', query),
    catalogOrder: () => '/principles/catalog/order',
    catalogPrint: (division?: string) => withQuery('/principles/catalog/print', { division }),
    detail: (code: string, versionNo?: number | string | null) =>
      versioned(webLinks.artifact('PRN', code), versionNo),
    version: (code: string, versionNo: number | string) => `/principles/${code}/v/${versionNo}`,
    edit: (code: string, versionNo?: number) => versioned(`/principles/${code}/edit`, versionNo),
    compare: (code: string, query?: Query) => compare(`/principles/${code}`, query),
    print: (code: string) => `/principles/${code}/print`,
  },

  baselines: {
    list: () => '/baselines',
    create: () => '/baselines/new',
    radar: (query = '') => (query ? `/baselines/radar?${query}` : '/baselines/radar'),
    radarPrint: (query = '') => (query ? `/baselines/radar/print?${query}` : '/baselines/radar/print'),
    detail: (code: string, versionNo?: number | string | null) =>
      versioned(webLinks.artifact('BSL', code), versionNo),
    version: (code: string, versionNo: number | string) => `/baselines/${code}/v/${versionNo}`,
    edit: (code: string, versionNo?: number) => versioned(`/baselines/${code}/edit`, versionNo),
    compare: (code: string, query?: Query) => compare(`/baselines/${code}`, query),
    print: (code: string) => `/baselines/${code}/print`,
  },

  adrs: {
    list: (query?: Query) => withQuery('/adrs', query),
    create: (query?: Query) => withQuery('/adrs/new', query),
    timeline: () => '/adrs/timeline',
    detail: (code: string, versionNo?: number | string | null) =>
      versioned(webLinks.artifact('ADR', code), versionNo),
    edit: (code: string, versionNo?: number) => versioned(`/adrs/${code}/edit`, versionNo),
    compare: (code: string, query?: Query) => compare(`/adrs/${code}`, query),
    graph: (code: string) => `/adrs/${code}/graph`,
    print: (code: string, versionNo: number) => `/adrs/${code}/print?v=${versionNo}`,
    byTechnology: (technology: Named) =>
      withQuery('/adrs', {
        technologyId: technology.id,
        technologyName: technology.name,
        includeRetired: true,
      }),
    bySystem: (system: Named) =>
      withQuery('/adrs', { systemId: system.id, systemName: system.name, includeRetired: true }),
  },

  reviews: {
    list: () => '/reviews',
    create: (system?: Named, project?: string) =>
      withQuery('/reviews/new', { project, systemId: system?.id, systemName: system?.name }),
    detail: (code: string) => webLinks.artifact('REV', code),
    finding: (code: string, no: number) => webLinks.finding(code, no),
    version: (code: string, versionNo: number | string) => `/reviews/${code}/v/${versionNo}`,
    edit: (code: string, versionNo?: number) => versioned(`/reviews/${code}/edit`, versionNo),
    compare: (code: string, query?: Query) => compare(`/reviews/${code}`, query),
    print: (code: string, versionNo: number) => `/reviews/${code}/print?v=${versionNo}`,
  },

  compliance: {
    dashboard: () => '/compliance',
    assessments: () => '/compliance/assessments',
    campaigns: () => '/compliance/campaigns',
    newCampaign: () => '/compliance/campaigns/new',
    editCampaign: (id: string) => `/compliance/campaigns/${id}/edit`,
    campaign: (id: string) => `/compliance/campaigns/${id}`,
    detail: (code: string) => webLinks.artifact('CMP', code),
    action: (code: string, actionNo: number) => webLinks.action(code, actionNo),
    version: (code: string, versionNo: number | string) => `/compliance/${code}/v/${versionNo}`,
    selfCheck: (code: string) => `/compliance/${code}/self-check`,
    judge: (code: string) => `/compliance/${code}/judge`,
    compare: (code: string, query?: Query) => compare(`/compliance/${code}`, query),
    print: (code: string, versionNo: number) => `/compliance/${code}/print?v=${versionNo}`,
  },

  clients: {
    solutions: (id: string, query?: Query) => withQuery(`/clients/${id}/solutions`, query),
  },

  systems: {
    reviews: (id: string, query?: Query) => withQuery(`/systems/${id}/reviews`, query),
    compliance: (id: string, query?: Query) => withQuery(`/systems/${id}/compliance`, query),
    stack: (id: string, query?: Query) => withQuery(`/systems/${id}/stack`, query),
  },

  advisor: {
    list: () => '/advisor',
    create: (project?: string) => withQuery('/advisor/new', { project }),
    gaps: () => '/advisor/gaps',
    /** 사전영업 권고를 RFP 단계로 이어가는 새 요청(047) */
    continueFrom: (presalesId: string) => withQuery('/advisor/new', { basedOn: presalesId }),
    detail: (id: string) => webLinks.advisor(id),
    attachmentDownload: (id: string) => `/api/v1/advisor/attachments/${id}/download`,
  },

  projects: {
    list: (q?: string) => withQuery('/projects', { q }),
    detail: (id: string) => `/projects/${id}`,
    create: () => '/projects/new',
    edit: (id: string) => `/projects/${id}/edit`,
  },

  /** 제안서(072). 프로젝트마다 하나라 프로젝트 id로 연다 */
  proposals: {
    list: () => '/proposals',
    detail: (projectId: string) => `/proposals/${projectId}`,
  },

  admin: {
    users: () => '/admin/users',
    user: (id: string) => webLinks.user(id),
    taxonomy: () => '/admin/taxonomy',
    audit: () => '/admin/audit',
    reviewGates: () => '/admin/review-gates',
    complianceTemplates: () => '/admin/compliance-templates',
    ai: () => '/admin/ai',
  },
} as const
