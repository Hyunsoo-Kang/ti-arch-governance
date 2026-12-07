import { cookies } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import { type ReactNode, Suspense } from 'react'
import { ChatDock } from '@/features/chat/chat-dock'
import { PageTransition } from '@/shared/ui/motion/page-transition'
import { RouteProgress } from '@/shared/ui/route-progress'
import { fitsFromCookies } from '@/shared/ui/fit-cookie'
import { FitRowsProvider } from '@/shared/ui/use-fit-rows'
import { aiEnabled } from './advisor/ai-status'
import { getMe } from './me'
import { navActions, navGroups } from './nav-items'
import { Sidebar } from './sidebar'
import type { Theme } from './theme-toggle'
import { Topbar } from './topbar'

const THEMES = new Set<string>(['light', 'dark'])

export default async function ShellLayout({ children }: { children: ReactNode }) {
  const [me, jar, t, ai] = await Promise.all([getMe(), cookies(), getTranslations('nav'), aiEnabled()])
  const theme = jar.get('tig_theme')?.value
  const groups = navGroups(t, me.permissions, ai)

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <Suspense fallback={null}>
        <RouteProgress />
      </Suspense>
      <Sidebar
        groups={groups}
        initialCollapsed={jar.get('tig_sidebar')?.value === 'collapsed'}
        actions={navActions(t, me.permissions)}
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
          <FitRowsProvider value={fitsFromCookies(jar.getAll())}>
            <PageTransition>{children}</PageTransition>
          </FitRowsProvider>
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
