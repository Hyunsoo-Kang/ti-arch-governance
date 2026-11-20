'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { useOverHero } from './topbar-frame'

export function DivisionFilter({ divisions }: { divisions: { code: string; name: string }[] }) {
  const t = useTranslations('nav')
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const over = useOverHero()
  if (divisions.length < 2) return null
  const current = params.get('division') ?? ''

  function choose(code: string) {
    const next = new URLSearchParams(params.toString())
    if (code) next.set('division', code)
    else next.delete('division')
    const query = next.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  const options = [{ code: '', name: t('allDivisions') }, ...divisions]
  return (
    <div
      role="radiogroup"
      aria-label={t('division')}
      className={cn(
        'app-no-drag hidden h-10 items-center gap-0.5 rounded-full border p-1 lg:flex',
        over ? 'border-white/25 bg-white/10 backdrop-blur' : 'bg-surface',
      )}
    >
      {options.map((option) => {
        const selected = current === option.code
        return (
          <button
            key={option.code || 'all'}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => choose(option.code)}
            className={cn(
              'h-8 rounded-full px-3 text-xs font-bold transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
              selected
                ? 'bg-action text-white'
                : over
                  ? 'text-white/80 hover:text-white'
                  : 'text-muted hover:text-foreground',
            )}
          >
            {option.name}
          </button>
        )
      })}
    </div>
  )
}
