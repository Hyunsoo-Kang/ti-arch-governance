import { cookies } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import { type ReactNode, Suspense } from 'react'
import { ChatDock } from '@/features/chat/chat-dock'
import { RouteProgress } from '@/shared/ui/route-progress'
import { fitsFromCookies } from '@/shared/ui/fit-cookie'
import { FitRowsProvider } from '@/shared/ui/use-fit-rows'
import { aiEnabled } from './advisor/ai-status'
import { getMe } from './me'
import type { NavGroup, NavItem } from './nav-items'
import { Sidebar } from './sidebar'
import type { Theme } from './theme-toggle'
import { Topbar } from './topbar'

const THEMES = new Set<string>(['light', 'dark'])

export default async function ShellLayout({ children }: { children: ReactNode }) {
  const [me, jar, t, ai] = await Promise.all([getMe(), cookies(), getTranslations('nav'), aiEnabled()])
  const theme = jar.get('tig_theme')?.value
  const admin: NavItem[] = [
    ...(me.permissions.includes('users.manage')
      ? [{ href: '/admin/users', label: t('users'), icon: 'users' as const }]
      : []),
    ...(me.permissions.includes('taxonomy.manage')
      ? [{ href: '/admin/taxonomy', label: t('taxonomy'), icon: 'taxonomy' as const }]
      : []),
    ...(me.permissions.includes('audit.read')
      ? [{ href: '/admin/audit', label: t('audit'), icon: 'audit' as const }]
      : []),
    ...(me.permissions.includes('review.template.edit')
      ? [{ href: '/admin/review-gates', label: t('reviewGates'), icon: 'gates' as const }]
      : []),
    ...(me.permissions.includes('ai.manage')
      ? [{ href: '/admin/ai', label: t('aiSettings'), icon: 'aiSettings' as const }]
      : []),
    ...(me.permissions.includes('compliance.template.edit')
      ? [
          {
            href: '/admin/compliance-templates',
            label: t('complianceTemplates'),
            icon: 'templates' as const,
          },
        ]
      : []),
  ]
  const groups: NavGroup[] = [
    {
      label: t('groupMenu'),
      items: [
        { href: '/', label: t('home'), icon: 'home', exact: true },
        { href: '/projects', label: t('projects'), icon: 'projects' },
      ],
    },
    {
      label: t('groupPrinciples'),
      items: [
        { href: '/principles', label: t('principles'), icon: 'principles' },
        { href: '/principles/catalog', label: t('catalog'), icon: 'catalog' },
      ],
    },
    {
      label: t('baselineGroup'),
      items: [
        { href: '/baselines', label: t('baselines'), icon: 'baselines' },
        { href: '/baselines/radar', label: t('radar'), icon: 'radar' },
      ],
    },
    {
      label: t('adrGroup'),
      items: [
        { href: '/adrs', label: t('adrs'), icon: 'adrs' },
        { href: '/adrs/timeline', label: t('adrTimeline'), icon: 'timeline' },
      ],
    },
    { label: t('reviewGroup'), items: [{ href: '/reviews', label: t('reviews'), icon: 'reviews' }] },
    {
      label: t('complianceGroup'),
      items: [
        { href: '/compliance', label: t('complianceDashboard'), icon: 'compliance', exact: true },
        { href: '/compliance/assessments', label: t('complianceAssessments'), icon: 'assessments' },
        { href: '/compliance/campaigns', label: t('complianceCampaigns'), icon: 'campaigns' },
      ],
    },
    ...(ai
      ? [
          {
            label: t('advisorGroup'),
            items: [
              { href: '/advisor/new', label: t('advisorNew'), icon: 'advisor' as const },
              { href: '/advisor', label: t('advisorHistory'), icon: 'advisorHistory' as const, exact: true },
            ],
          },
        ]
      : []),
    ...(admin.length > 0 ? [{ label: t('groupAdmin'), items: admin }] : []),
  ]

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <Suspense fallback={null}>
        <RouteProgress />
      </Suspense>
      <Sidebar
        groups={groups}
        initialCollapsed={jar.get('tig_sidebar')?.value === 'collapsed'}
        actions={[
          ...(me.permissions.includes('principle.create')
            ? [{ href: '/principles/new', label: t('newPrinciple') }]
            : []),
          ...(me.permissions.includes('baseline.create')
            ? [{ href: '/baselines/new', label: t('newBaseline'), prefix: '/baselines' }]
            : []),
          ...(me.permissions.includes('adr.create') || me.permissions.includes('adr.propose')
            ? [{ href: '/adrs/new', label: t('newAdr'), prefix: '/adrs' }]
            : []),
          ...(me.permissions.includes('review.create')
            ? [{ href: '/reviews/new', label: t('newReview'), prefix: '/reviews' }]
            : []),
          ...(me.permissions.includes('compliance.campaign.manage')
            ? [
                {
                  href: '/compliance/campaigns?new=1',
                  label: t('newCampaign'),
                  prefix: '/compliance/campaigns',
                },
              ]
            : []),
        ]}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <div
          role="region"
          aria-label={t('content')}
          tabIndex={0}
          className="relative min-h-0 flex-1 overflow-y-auto focus:outline-none"
        >
          <Topbar
            me={me}
            groups={groups}
            themeCookie={theme && THEMES.has(theme) ? (theme as Theme) : null}
          />
          <FitRowsProvider value={fitsFromCookies(jar.getAll())}>{children}</FitRowsProvider>
        </div>
      </div>
      {ai ? (
        <Suspense fallback={null}>
          <ChatDock />
        </Suspense>
      ) : null}
    </div>
  )
}
