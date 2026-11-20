import type { ReactNode } from 'react'
import { AppHeader } from './app-header'
import { getMe } from './me'

export default async function ShellLayout({ children }: { children: ReactNode }) {
  const me = await getMe()
  return (
    <div className="min-h-dvh bg-background">
      <AppHeader me={me} />
      {children}
    </div>
  )
}
