'use client'

import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { cn } from '@/shared/lib/cn'

export type Theme = 'light' | 'system' | 'dark'

const OPTIONS: readonly { value: Theme; icon: LucideIcon }[] = [
  { value: 'light', icon: Sun },
  { value: 'system', icon: Monitor },
  { value: 'dark', icon: Moon },
]
const COOKIE = 'tig_theme'
const YEAR = 60 * 60 * 24 * 365

function apply(theme: Theme): void {
  const root = document.documentElement
  if (theme === 'system') delete root.dataset['theme']
  else root.dataset['theme'] = theme
  document.cookie =
    theme === 'system'
      ? `${COOKIE}=; path=/; max-age=0`
      : `${COOKIE}=${theme}; path=/; max-age=${YEAR}; samesite=lax`
}

export function ThemeToggle({ cookie, saved }: { cookie: Theme | null; saved: Theme }) {
  const t = useTranslations('theme')
  const [theme, setTheme] = useState<Theme>(cookie ?? saved)

  useEffect(() => {
    if (cookie === null && saved !== 'system') apply(saved)
  }, [cookie, saved])

  function choose(next: Theme) {
    setTheme(next)
    apply(next)
    void api.PATCH('/api/v1/me/preferences', { body: { theme: next } })
  }

  const index = OPTIONS.findIndex((o) => o.value === theme)

  return (
    <div
      role="radiogroup"
      aria-label={t('label')}
      className="relative flex h-10 items-center gap-1 rounded-full border bg-surface p-1 transition-colors group-data-[hero=true]/top:border-white/25 group-data-[hero=true]/top:bg-white/10 group-data-[hero=true]/top:backdrop-blur"
    >
      <span
        aria-hidden
        className="absolute top-1 left-1 size-8 rounded-full bg-background shadow-card ring-1 ring-border transition-transform duration-300 ease-[cubic-bezier(0.34,1.4,0.64,1)]"
        style={{ transform: `translateX(${index * 36}px)` }}
      />
      {OPTIONS.map(({ value, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          aria-label={t(value)}
          title={t(value)}
          onClick={() => choose(value)}
          className={cn(
            'relative grid size-8 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
            theme === value
              ? 'text-link'
              : 'text-muted hover:text-foreground group-data-[hero=true]/top:text-white/80 group-data-[hero=true]/top:hover:text-white',
          )}
        >
          <Icon aria-hidden className="size-4" />
        </button>
      ))}
    </div>
  )
}
