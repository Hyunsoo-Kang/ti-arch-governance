import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'
import { AuthAside } from './auth-aside'

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('landing')
  return (
    <div className="grid min-h-dvh bg-background lg:h-dvh lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:overflow-hidden">
      <AuthAside />
      <div className="flex min-h-0 flex-col">
        <div className="relative flex min-h-0 flex-1 flex-col lg:overflow-y-auto">
          <main className="m-auto flex w-full justify-center px-6 py-12 lg:px-16 [@media(max-height:760px)]:py-4">
            <div className="w-full max-w-[420px]">{children}</div>
          </main>
        </div>
        <footer className="px-6 py-4 text-center text-xs text-muted">{t('footer')}</footer>
      </div>
    </div>
  )
}
