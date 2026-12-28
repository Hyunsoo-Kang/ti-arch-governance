import { routes } from '@/shared/lib/routes'

export type NavIcon =
  | 'home'
  | 'users'
  | 'audit'
  | 'taxonomy'
  | 'principles'
  | 'catalog'
  | 'baselines'
  | 'radar'
  | 'adrs'
  | 'timeline'
  | 'reviews'
  | 'gates'
  | 'compliance'
  | 'assessments'
  | 'campaigns'
  | 'templates'
  | 'advisor'
  | 'advisorHistory'
  | 'knowledgeGaps'
  | 'projects'
  | 'proposals'
  | 'aiSettings'

export interface NavItem {
  href: string
  label: string
  icon: NavIcon
  exact?: boolean
  /** 상위 메뉴. 그 아래에 들여 보인다 */
  parent?: { href: string; label: string }
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

export interface NavAction {
  href: string
  label: string
  /** 이 경로 아래에서 우선 보이는 동작(없으면 기본) */
  prefix?: string
}

interface NavEntry {
  href: string
  label: string
  icon: NavIcon
  exact?: boolean
  permission?: string
  parent?: { href: string; label: string }
}

interface NavGroupEntry {
  label: string
  items: NavEntry[]
  ai?: boolean
}

interface ActionEntry {
  href: string
  label: string
  prefix?: string
  anyOf: string[]
}

const GROUPS: NavGroupEntry[] = [
  {
    label: 'groupMenu',
    items: [
      { href: routes.home(), label: 'home', icon: 'home', exact: true },
      { href: routes.projects.list(), label: 'projects', icon: 'projects' },
      // 제안서는 프로젝트에 딸린 것이고 없는 프로젝트도 있어 프로젝트 하위로 보인다(072)
      {
        href: routes.proposals.list(),
        label: 'proposals',
        icon: 'proposals',
        parent: { href: routes.projects.list(), label: 'projects' },
      },
    ],
  },
  {
    label: 'groupPrinciples',
    items: [
      { href: routes.principles.list(), label: 'principles', icon: 'principles' },
      { href: routes.principles.catalog(), label: 'catalog', icon: 'catalog' },
    ],
  },
  {
    label: 'baselineGroup',
    items: [
      { href: routes.baselines.list(), label: 'baselines', icon: 'baselines' },
      { href: routes.baselines.radar(), label: 'radar', icon: 'radar' },
    ],
  },
  {
    label: 'adrGroup',
    items: [
      { href: routes.adrs.list(), label: 'adrs', icon: 'adrs' },
      { href: routes.adrs.timeline(), label: 'adrTimeline', icon: 'timeline' },
    ],
  },
  { label: 'reviewGroup', items: [{ href: routes.reviews.list(), label: 'reviews', icon: 'reviews' }] },
  {
    label: 'complianceGroup',
    items: [
      { href: routes.compliance.dashboard(), label: 'complianceDashboard', icon: 'compliance', exact: true },
      { href: routes.compliance.assessments(), label: 'complianceAssessments', icon: 'assessments' },
      { href: routes.compliance.campaigns(), label: 'complianceCampaigns', icon: 'campaigns' },
    ],
  },
  {
    label: 'advisorGroup',
    ai: true,
    items: [
      { href: routes.advisor.create(), label: 'advisorNew', icon: 'advisor' },
      { href: routes.advisor.list(), label: 'advisorHistory', icon: 'advisorHistory', exact: true },
      {
        href: routes.advisor.gaps(),
        label: 'knowledgeGaps',
        icon: 'knowledgeGaps',
        permission: 'advisor.gaps.read',
      },
    ],
  },
  {
    label: 'groupAdmin',
    items: [
      { href: routes.admin.users(), label: 'users', icon: 'users', permission: 'users.manage' },
      { href: routes.admin.taxonomy(), label: 'taxonomy', icon: 'taxonomy', permission: 'taxonomy.manage' },
      { href: routes.admin.audit(), label: 'audit', icon: 'audit', permission: 'audit.read' },
      {
        href: routes.admin.reviewGates(),
        label: 'reviewGates',
        icon: 'gates',
        permission: 'review.template.edit',
      },
      { href: routes.admin.ai(), label: 'aiSettings', icon: 'aiSettings', permission: 'ai.manage' },
      {
        href: routes.admin.complianceTemplates(),
        label: 'complianceTemplates',
        icon: 'templates',
        permission: 'compliance.template.edit',
      },
    ],
  },
]

const ACTIONS: ActionEntry[] = [
  { href: routes.principles.create(), label: 'newPrinciple', anyOf: ['principle.create'] },
  {
    href: routes.baselines.create(),
    label: 'newBaseline',
    prefix: routes.baselines.list(),
    anyOf: ['baseline.create'],
  },
  {
    href: routes.adrs.create(),
    label: 'newAdr',
    prefix: routes.adrs.list(),
    anyOf: ['adr.create', 'adr.propose'],
  },
  {
    href: routes.reviews.create(),
    label: 'newReview',
    prefix: routes.reviews.list(),
    anyOf: ['review.create'],
  },
  {
    href: routes.compliance.newCampaign(),
    label: 'newCampaign',
    prefix: routes.compliance.campaigns(),
    anyOf: ['compliance.campaign.manage'],
  },
]

type Translate = (key: string) => string

export function navGroups(t: Translate, permissions: readonly string[], ai: boolean): NavGroup[] {
  return GROUPS.filter((group) => ai || !group.ai)
    .map((group) => ({
      label: t(group.label),
      items: group.items
        .filter((item) => !item.permission || permissions.includes(item.permission))
        .map(({ href, label, icon, exact, parent }) => ({
          href,
          label: t(label),
          icon,
          ...(exact ? { exact } : {}),
          ...(parent ? { parent: { href: parent.href, label: t(parent.label) } } : {}),
        })),
    }))
    .filter((group) => group.items.length > 0)
}

export function navActions(t: Translate, permissions: readonly string[]): NavAction[] {
  return ACTIONS.filter((action) => action.anyOf.some((p) => permissions.includes(p))).map(
    ({ href, label, prefix }) => ({ href, label: t(label), ...(prefix ? { prefix } : {}) }),
  )
}
