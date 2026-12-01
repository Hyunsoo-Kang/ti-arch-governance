'use client'

import { Plus } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { Button } from '@/shared/ui/button'
import { CampaignForm } from '../campaign-form'
import type { DivisionOption, TemplateOption } from './template-options'

/** "새 회차" 버튼. 주소에 `?new=1`(사이드바 "새 회차")이 있으면 바로 연다 */
export function NewCampaignButton({
  templates,
  divisions,
}: {
  templates: TemplateOption[]
  divisions: DivisionOption[]
}) {
  const t = useTranslations('compliance.campaigns')
  const wantsNew = useSearchParams().get('new') === '1'
  const [open, setOpen] = useState(wantsNew)
  useEffect(() => {
    if (wantsNew) setOpen(true)
  }, [wantsNew])
  const change = (next: boolean) => {
    setOpen(next)
    if (!next) {
      const url = new URL(window.location.href)
      if (url.searchParams.has('new')) {
        url.searchParams.delete('new')
        window.history.replaceState(null, '', `${url.pathname}${url.search}`)
      }
    }
  }
  return (
    <>
      <Button className="rounded-full" onClick={() => change(true)}>
        <Plus aria-hidden strokeWidth={2} className="size-4" />
        {t('new')}
      </Button>
      {open ? (
        <CampaignForm open={open} onOpenChange={change} templates={templates} divisions={divisions} />
      ) : null}
    </>
  )
}
