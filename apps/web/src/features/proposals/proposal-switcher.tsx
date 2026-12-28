'use client'

import { useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { DropdownMenu } from 'radix-ui'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { routes } from '@/shared/lib/routes'
import { Button, heroButtonClass } from '@/shared/ui/button'
import { MENU_CLASS, MENU_ITEM_CLASS } from './menu-styles'

/** 머리에서 다른 프로젝트의 제안서로 바로 옮긴다. 최근에 고친 순 */
export function ProposalSwitcher({ projectId }: { projectId: string }) {
  const t = useTranslations('proposals.switcher')
  const [open, setOpen] = useState(false)
  const list = useQuery({
    queryKey: ['proposal-shelf', 'switcher'] as const,
    enabled: open,
    queryFn: () =>
      unwrap(api.GET('/api/v1/project-proposals', { params: { query: { started: true, limit: 20 } } })),
  })
  const others = list.data?.items.filter((p) => p.projectId !== projectId) ?? []
  return (
    <DropdownMenu.Root modal={false} open={open} onOpenChange={setOpen}>
      <DropdownMenu.Trigger asChild>
        <Button type="button" variant="outline" className={heroButtonClass}>
          {t('label')}
          <ChevronDown aria-hidden className="size-4" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} className={`${MENU_CLASS} w-80`}>
          <div className="max-h-72 overflow-y-auto">
            {others.map((p) => (
              <DropdownMenu.Item key={p.projectId} asChild>
                <Link
                  href={routes.proposals.detail(p.projectId)}
                  className={`${MENU_ITEM_CLASS} h-auto py-2`}
                >
                  <span className="min-w-0">
                    <span className="block truncate">{p.name}</span>
                    <span className="block truncate text-xs font-normal text-muted">
                      {p.clientName ?? p.divisionName}
                    </span>
                  </span>
                </Link>
              </DropdownMenu.Item>
            ))}
            {others.length === 0 ? (
              <p className="px-3 py-3 text-sm text-muted">
                {list.isPending ? t('loading') : list.isError ? t('error') : t('none')}
              </p>
            ) : null}
          </div>
          <DropdownMenu.Separator className="my-1.5 h-px bg-border" />
          <DropdownMenu.Item asChild>
            <Link href={routes.proposals.list()} className={MENU_ITEM_CLASS}>
              {t('all')}
            </Link>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
