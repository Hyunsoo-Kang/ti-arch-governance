import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { routes } from '@/shared/lib/routes'
import { Button } from '@/shared/ui/button'

export function NewCampaignButton() {
  const t = useTranslations('compliance.campaigns')
  return (
    <Button asChild className="rounded-full">
      <Link href={routes.compliance.newCampaign()}>
        <Plus aria-hidden strokeWidth={2} className="size-4" />
        {t('new')}
      </Link>
    </Button>
  )
}
