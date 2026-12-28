'use client'

import { Check, ChevronDown, ClipboardCopy, FileSpreadsheet, ListTree, Share } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { DropdownMenu } from 'radix-ui'
import { Button } from '@/shared/ui/button'
import { useCopied } from '@/shared/ui/use-copied'
import { MENU_CLASS, MENU_ITEM_CLASS } from './menu-styles'

/** 내보내기: 목차 글, 내용 글, 조견표 엑셀 */
export function ExportMenu({
  outlineText,
  contentText,
  busy,
  onDownload,
}: {
  outlineText: () => string
  /** 쓴 내용이 없으면 null */
  contentText: (() => string) | null
  busy: boolean
  onDownload: () => void
}) {
  const t = useTranslations('proposals')
  const [copied, copy] = useCopied()
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <Button type="button" variant="outline" size="toolbar">
          {copied ? <Check aria-hidden className="size-4" /> : <Share aria-hidden className="size-4" />}
          {copied ? t('copied') : t('exportMenu')}
          <ChevronDown aria-hidden className="size-4 text-muted" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="start" sideOffset={6} className={`${MENU_CLASS} w-60`}>
          <DropdownMenu.Item className={MENU_ITEM_CLASS} onSelect={() => copy(outlineText())}>
            <ListTree aria-hidden className="size-4 text-muted" />
            {t('copy')}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            className={MENU_ITEM_CLASS}
            disabled={!contentText}
            onSelect={() => contentText && copy(contentText())}
          >
            <ClipboardCopy aria-hidden className="size-4 text-muted" />
            {t('copyContent')}
          </DropdownMenu.Item>
          <DropdownMenu.Item className={MENU_ITEM_CLASS} disabled={busy} onSelect={onDownload}>
            <FileSpreadsheet aria-hidden className="size-4 text-muted" />
            {t('export')}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
