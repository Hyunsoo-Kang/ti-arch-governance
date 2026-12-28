'use client'

import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'

const SIZE = {
  md: 'max-w-md',
  lg: 'max-h-[calc(100dvh-32px)] max-w-lg overflow-y-auto',
  xl: 'max-h-[calc(100dvh-32px)] max-w-3xl overflow-y-auto',
} as const

export function CatalogDialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  descriptionClassName,
  closeLabel,
  size = 'md',
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger: ReactNode
  title: ReactNode
  description: ReactNode
  descriptionClassName: string
  closeLabel?: string
  size?: keyof typeof SIZE
  children: ReactNode
}) {
  const heading = <Dialog.Title className="text-lg font-black text-brand">{title}</Dialog.Title>
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim/50 backdrop-blur-[2px]" />
        <Dialog.Content
          className={cn(
            'm-wipe-down fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-32px)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl bg-surface p-6 shadow-card focus:outline-none',
            SIZE[size],
          )}
        >
          {closeLabel ? (
            <div className={cn('flex items-start justify-between', size !== 'md' && 'gap-3')}>
              {heading}
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon" aria-label={closeLabel}>
                  <X aria-hidden className="size-4" />
                </Button>
              </Dialog.Close>
            </div>
          ) : (
            heading
          )}
          <Dialog.Description className={descriptionClassName}>{description}</Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
