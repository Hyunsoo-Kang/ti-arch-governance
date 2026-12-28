'use client'

import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { Button } from '@/shared/ui/button'
import { type DiffField, VersionDiff } from './version-diff'

export function ConflictDialog({
  open,
  fields,
  onKeepMine,
  onUseLatest,
}: {
  open: boolean
  fields: DiffField[]
  onKeepMine: () => void
  onUseLatest: () => void
}) {
  const t = useTranslations('principles.conflict')
  return (
    <Dialog.Root open={open}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim/50 backdrop-blur-[2px]" />
        <Dialog.Content
          onEscapeKeyDown={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => event.preventDefault()}
          className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[85dvh] w-[calc(100%-32px)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-2xl bg-surface p-6 shadow-card focus:outline-none"
        >
          <div>
            <Dialog.Title className="text-lg font-black text-brand">{t('title')}</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
              {t('lead')}
            </Dialog.Description>
          </div>
          <div className="min-h-0 overflow-y-auto pr-1">
            <p className="mb-3 text-xs text-muted">{t('legend')}</p>
            <VersionDiff fields={fields} emptyLabel={t('same')} />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={onUseLatest}>
              {t('useLatest')}
            </Button>
            <Button type="button" onClick={onKeepMine}>
              {t('keepMine')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
