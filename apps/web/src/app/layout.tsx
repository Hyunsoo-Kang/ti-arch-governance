import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import type { ReactNode } from 'react'
import { NextIntlClientProvider } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { QueryProvider } from '@/shared/lib/query/provider'
import './globals.css'

const THEMES = new Set(['light', 'dark'])

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app')
  return { title: t('title') }
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const theme = (await cookies()).get('tig_theme')?.value
  return (
    <html lang="ko" data-theme={theme && THEMES.has(theme) ? theme : undefined} suppressHydrationWarning>
      <body className="min-h-dvh bg-background text-foreground">
        <NextIntlClientProvider>
          <QueryProvider>{children}</QueryProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
