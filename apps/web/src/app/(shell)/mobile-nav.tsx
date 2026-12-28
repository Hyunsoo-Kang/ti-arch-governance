'use client'

import { Menu, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import type { NavGroup } from './nav-items'
import { Brand, NavList } from './sidebar'
import { useOverHero } from './topbar-frame'
import { cn } from '@/shared/lib/cn'

export function MobileNav({ groups }: { groups: NavGroup[] }) {
  const t = useTranslations('nav')
  const [open, setOpen] = useState(false)
  const over = useOverHero()
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label={t('open')}
          className={cn(
            'grid size-10 place-items-center rounded-xl lg:hidden',
            over ? 'text-white hover:bg-white/15' : 'text-foreground hover:bg-surface-2',
          )}
        >
          <Menu aria-hidden className="size-5" />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim/40 backdrop-blur-[2px] lg:hidden" />
        <Dialog.Content className="m-drawer-in fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-surface px-3 py-4 shadow-card focus:outline-none lg:hidden">
          <Dialog.Title className="sr-only">{t('main')}</Dialog.Title>
          <div className="flex h-10 shrink-0 items-center justify-between pl-1.5">
            <Brand />
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={t('close')}
                className="grid size-9 place-items-center rounded-xl text-muted hover:bg-surface-2"
              >
                <X aria-hidden className="size-4" />
              </button>
            </Dialog.Close>
          </div>
          <nav
            aria-label={t('main')}
            className="-mx-3 mt-6 -mb-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-2 pb-6"
          >
            <NavList groups={groups} onNavigate={() => setOpen(false)} />
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
